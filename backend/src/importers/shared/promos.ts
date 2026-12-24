// src/importers/shared/promos.ts
import type { DataSource } from 'typeorm';
import { readAudience } from './audience';
import {
  type Database,
  findSourceId,
  recordRun,
  select,
  sendRows,
} from './database';
import { findPromoChains, isForAnyStore } from './promo-chains';

export type CardKind = 'credit' | 'debit' | 'wallet' | 'club';

export interface Promo {
  id: string;
  url: string;
  finished: boolean;
  // Dónde se usa: "ChangoMás", "Supermercados adheridos"
  merchant: string;
  title: string;
  percentOff: number | null;
  // Máximo de cuotas sin interés
  installments: number | null;
  capCents: number | null;
  capPeriod: string | null;
  minCents: number | null;
  // 1 = lunes, 7 = domingo
  weekdays: number[];
  channel: 'store' | 'online' | 'both';
  validFrom: string;
  validTo: string;
  issuers: string[];
  // Tarjeta vacía = dinero en cuenta, o ser socio del club
  cards: { network: string | null; kind: CardKind }[];
  terms: string | null;
}

export interface PromoSource {
  name: string;
  url: string;
}

export interface PromoResult {
  read: number;
  saved: number;
  finished: number;
  // Comercios que no están en nuestra base
  skippedMerchants: string[];
}

export async function savePromos(
  db: DataSource,
  source: PromoSource,
  promos: Promo[],
  today: string,
): Promise<PromoResult> {
  return db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, { ...source, kind: 'promos' });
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
      read: promos.length,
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
  promos: Promo[],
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
  promos: Promo[],
): Promise<void> {
  await sendRows(
    db,
    promos,
    `INSERT INTO promotions (source_id, external_id, title, percent_off,
       installments, interest_free, cap_cents, cap_period, min_cents, weekdays,
       channel, valid_from, valid_to, url, terms, audience)
     SELECT ${sourceId}, id, title, percent_off, installments,
       CASE WHEN installments IS NOT NULL THEN true END,
       cap_cents, cap_period, min_cents, weekdays::smallint[], channel,
       valid_from, valid_to, url, terms, audience
     FROM unnest($1::text[], $2::text[], $3::numeric[], $4::smallint[],
       $5::bigint[], $6::text[], $7::bigint[], $8::text[], $9::text[],
       $10::date[], $11::date[], $12::text[], $13::text[],
       $14::text[])
       AS n (id, title, percent_off, installments, cap_cents, cap_period,
         min_cents, weekdays, channel, valid_from, valid_to, url, terms,
         audience)
     ON CONFLICT (source_id, external_id) DO UPDATE SET
       title = excluded.title, percent_off = excluded.percent_off,
       installments = excluded.installments,
       interest_free = excluded.interest_free,
       cap_cents = excluded.cap_cents, cap_period = excluded.cap_period,
       min_cents = excluded.min_cents, weekdays = excluded.weekdays,
       channel = excluded.channel, valid_from = excluded.valid_from,
       valid_to = excluded.valid_to, url = excluded.url, terms = excluded.terms,
       audience = excluded.audience`,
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
      promo.url,
      promo.terms,
      readAudience(promo),
    ],
  );
}

// [banco, tarjeta, tipo]
function paymentMethodsOf(promo: Promo): (string | null)[][] {
  return promo.issuers.flatMap((issuer) =>
    promo.cards.map(({ network, kind }) => [issuer, network, kind]),
  );
}

async function savePaymentMethods(
  db: Database,
  promos: Promo[],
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
  rows: { promo: Promo; chainIds: number[] }[],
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
