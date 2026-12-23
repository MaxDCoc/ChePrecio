// src/importers/modo/modo-importer.ts
import type { DataSource } from 'typeorm';
import {
  type Database,
  findSourceId,
  recordRun,
  select,
  sendRows,
} from '../shared/database';
import { fetchText, inParallel } from '../shared/http';
import { findPromoChains, isForAnyStore, isWorthReading } from './modo-chains';
import { type ModoPromo, parsePromoPage } from './modo-page';

const SITE = 'https://www.modo.com.ar';
const PAGES_AT_ONCE = 4;

export interface ModoResult {
  pages: number;
  saved: number;
  finished: number;
  // Comercios que no están en nuestra base
  skippedMerchants: string[];
}

export async function importModo(db: DataSource): Promise<ModoResult> {
  const slugs = await findSlugs(new Date());
  const promos = await inParallel(slugs, PAGES_AT_ONCE, async (slug) => {
    const html = await fetchText(`${SITE}/promos/${slug}`);
    return html === null ? null : parsePromoPage(html);
  });
  return savePromos(
    db,
    promos.filter((promo) => promo !== null),
    new Date().toISOString().slice(0, 10),
  );
}

// Las destacadas de la portada más las de nuestras cadenas
async function findSlugs(today: Date): Promise<string[]> {
  const [sitemap, home] = await Promise.all([
    fetchText(`${SITE}/sitemap.xml`),
    fetchText(`${SITE}/promos`),
  ]);
  const slugs = (text: string | null) =>
    [...(text ?? '').matchAll(/\/promos\/([\w-]+)/g)].map(([, slug]) => slug);
  const found = slugs(sitemap).filter((slug) => isWorthReading(slug, today));
  if (found.length === 0) throw new Error('MODO no devolvió ninguna promo');
  return [...new Set([...slugs(home), ...found])];
}

export async function savePromos(
  db: DataSource,
  promos: ModoPromo[],
  today: string,
): Promise<ModoResult> {
  return db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, {
      name: 'MODO',
      kind: 'promos',
      url: `${SITE}/promos`,
    });
    const chains = new Map(
      (
        await select<{ id: number; name: string }>(
          tx,
          'SELECT id, name FROM chains',
        )
      ).map((chain) => [chain.name, chain.id]),
    );

    const finished = promos.filter((promo) => promo.finished);
    await closePromos(tx, sourceId, finished, today);

    const skipped = new Set<string>();
    const rows = promos.flatMap((promo) => {
      if (promo.finished) return [];
      if (promo.percentOff === null && promo.installments === null) return [];
      const chainIds = findPromoChains(promo.merchant).flatMap(
        (name) => chains.get(name) ?? [],
      );
      if (chainIds.length === 0 && !isForAnyStore(promo.merchant)) {
        skipped.add(promo.merchant);
        return [];
      }
      return [{ promo, chainIds }];
    });

    await upsertPromos(
      tx,
      sourceId,
      rows.map((row) => row.promo),
    );
    await savePaymentMethods(
      tx,
      rows.map((row) => row.promo),
    );
    await linkPromos(tx, sourceId, rows);
    await recordRun(tx, sourceId, today, promos.length, rows.length);
    return {
      pages: promos.length,
      saved: rows.length,
      finished: finished.length,
      skippedMerchants: [...skipped].sort(),
    };
  });
}

// Una promo puede terminar antes de su fecha, cuando se acaba la plata
async function closePromos(
  db: Database,
  sourceId: number,
  promos: ModoPromo[],
  today: string,
): Promise<void> {
  await db.query(
    `UPDATE promotions SET valid_to = GREATEST(valid_from, $3::date - 1)
     WHERE source_id = $1 AND external_id = ANY ($2) AND valid_to >= $3::date`,
    [sourceId, promos.map((promo) => promo.id), today],
  );
}

async function upsertPromos(
  db: Database,
  sourceId: number,
  promos: ModoPromo[],
): Promise<void> {
  await sendRows(
    db,
    promos,
    `INSERT INTO promotions (source_id, external_id, title, percent_off,
       installments, interest_free, cap_cents, cap_period, min_cents, weekdays,
       channel, valid_from, valid_to, url, terms)
     SELECT ${sourceId}, id, title, percent_off, installments,
       CASE WHEN installments IS NOT NULL THEN true END,
       cap_cents, cap_period, min_cents, weekdays::smallint[], channel,
       valid_from, valid_to, url, terms
     FROM unnest($1::text[], $2::text[], $3::numeric[], $4::smallint[],
       $5::bigint[], $6::text[], $7::bigint[], $8::text[], $9::text[],
       $10::date[], $11::date[], $12::text[], $13::text[])
       AS n (id, title, percent_off, installments, cap_cents, cap_period,
         min_cents, weekdays, channel, valid_from, valid_to, url, terms)
     ON CONFLICT (source_id, external_id) DO UPDATE SET
       title = excluded.title, percent_off = excluded.percent_off,
       installments = excluded.installments,
       interest_free = excluded.interest_free,
       cap_cents = excluded.cap_cents, cap_period = excluded.cap_period,
       min_cents = excluded.min_cents, weekdays = excluded.weekdays,
       channel = excluded.channel, valid_from = excluded.valid_from,
       valid_to = excluded.valid_to, url = excluded.url, terms = excluded.terms`,
    (promo) => [
      promo.id,
      promo.title,
      promo.percentOff,
      promo.installments,
      promo.capCents,
      promo.capPeriod,
      promo.minCents,
      `{${promo.weekdays.join(',')}}`,
      promo.channel,
      promo.validFrom,
      promo.validTo,
      `${SITE}/promos/${promo.slug}`,
      promo.terms,
    ],
  );
}

// [banco, tarjeta, tipo]
function paymentMethodsOf(promo: ModoPromo): (string | null)[][] {
  return promo.issuers.flatMap((issuer) =>
    promo.cards.map(({ network, kind }) => [issuer, network, kind]),
  );
}

async function savePaymentMethods(
  db: Database,
  promos: ModoPromo[],
): Promise<void> {
  await sendRows(
    db,
    promos.flatMap(paymentMethodsOf),
    `INSERT INTO payment_methods (issuer, network, kind)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
     ON CONFLICT DO NOTHING`,
    (method) => method,
  );
}

// Dónde y con qué se usa cada promo. Se rehace entero: pudo haber cambiado.
async function linkPromos(
  db: Database,
  sourceId: number,
  rows: { promo: ModoPromo; chainIds: number[] }[],
): Promise<void> {
  const ids = rows.map((row) => row.promo.id);
  for (const table of ['promotion_chains', 'promotion_payment_methods']) {
    await db.query(
      `DELETE FROM ${table} WHERE promotion_id IN (
         SELECT id FROM promotions WHERE source_id = $1 AND external_id = ANY ($2))`,
      [sourceId, ids],
    );
  }
  await sendRows(
    db,
    rows.flatMap(({ promo, chainIds }) =>
      chainIds.map((chainId) => [promo.id, chainId]),
    ),
    `INSERT INTO promotion_chains (promotion_id, chain_id)
     SELECT p.id, n.chain_id FROM unnest($1::text[], $2::int[]) AS n (id, chain_id)
     JOIN promotions p ON p.source_id = ${sourceId} AND p.external_id = n.id`,
    (row) => row,
  );
  await sendRows(
    db,
    rows.flatMap(({ promo }) =>
      paymentMethodsOf(promo).map((method) => [promo.id, ...method]),
    ),
    `INSERT INTO promotion_payment_methods (promotion_id, payment_method_id)
     SELECT p.id, m.id
     FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
       AS n (id, issuer, network, kind)
     JOIN promotions p ON p.source_id = ${sourceId} AND p.external_id = n.id
     JOIN payment_methods m ON m.issuer = n.issuer AND m.kind = n.kind
       AND m.network IS NOT DISTINCT FROM n.network
     ON CONFLICT DO NOTHING`,
    (row) => row,
  );
}
