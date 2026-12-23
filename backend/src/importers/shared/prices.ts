// src/importers/shared/prices.ts
import { createHash } from 'crypto';
import { type Database, select, sendRows } from './database';

export interface IncomingPrice {
  productId: string;
  storeIds: number[];
  listCents: number;
  promo1Cents: number | null;
  promo1Text: string | null;
  promo2Cents: number | null;
  promo2Text: string | null;
}

const SAME_PRICE = `p.product_id = i.product_id AND p.group_id = i.group_id
  AND p.list_cents = i.list_cents
  AND p.promo1_cents IS NOT DISTINCT FROM i.promo1_cents
  AND p.promo1_text IS NOT DISTINCT FROM i.promo1_text
  AND p.promo2_cents IS NOT DISTINCT FROM i.promo2_cents
  AND p.promo2_text IS NOT DISTINCT FROM i.promo2_text`;

// Reemplaza los precios vigentes de una cadena por los de la fecha nueva.
// Los que siguen igual no se tocan; los que cambiaron o ya no están se
// cierran con el último día en que se vieron. Va dentro de una transacción.
export async function replaceChainPrices(
  db: Database,
  options: {
    sourceId: number;
    chainId: number;
    date: string;
    // Fecha de la carga anterior: hasta ahí valieron los precios viejos
    previousDate: string | null;
    prices: IncomingPrice[];
  },
): Promise<void> {
  const { sourceId, chainId, date, previousDate, prices } = options;
  const groups = await saveStoreGroups(
    db,
    prices.map((price) => price.storeIds),
  );

  await db.query(`CREATE TEMP TABLE incoming (
    product_id bigint, group_id int, list_cents bigint,
    promo1_cents bigint, promo1_text text, promo2_cents bigint, promo2_text text
  ) ON COMMIT DROP`);
  await sendRows(
    db,
    prices.map((price, i) => ({ price, groupId: groups[i] })),
    `INSERT INTO incoming SELECT * FROM unnest(
       $1::bigint[], $2::int[], $3::bigint[],
       $4::bigint[], $5::text[], $6::bigint[], $7::text[])`,
    ({ price, groupId }) => [
      price.productId,
      groupId,
      price.listCents,
      price.promo1Cents,
      price.promo1Text,
      price.promo2Cents,
      price.promo2Text,
    ],
  );
  await db.query('ANALYZE incoming');

  // Un grupo siempre es de una sola cadena: alcanza con mirar la primera
  await db.query(
    `UPDATE prices p SET valid_to = GREATEST(p.valid_from, $3::date)
     FROM store_groups g JOIN stores s ON s.id = g.store_ids[1]
     WHERE p.group_id = g.id AND s.chain_id = $1
       AND p.source_id = $2 AND p.valid_to IS NULL
       AND NOT EXISTS (SELECT 1 FROM incoming i WHERE ${SAME_PRICE})`,
    [chainId, sourceId, previousDate ?? date],
  );
  await db.query(
    `INSERT INTO prices (product_id, group_id, source_id, list_cents,
       promo1_cents, promo1_text, promo2_cents, promo2_text, valid_from)
     SELECT i.product_id, i.group_id, $1, i.list_cents,
       i.promo1_cents, i.promo1_text, i.promo2_cents, i.promo2_text, $2
     FROM incoming i
     WHERE NOT EXISTS (
       SELECT 1 FROM prices p
       WHERE p.source_id = $1 AND p.valid_to IS NULL AND ${SAME_PRICE})`,
    [sourceId, date],
  );
}

// Id del grupo de cada lista de sucursales. La misma lista se guarda una vez.
export async function saveStoreGroups(
  db: Database,
  lists: number[][],
): Promise<number[]> {
  const byFingerprint = new Map<string, string>();
  const fingerprints = lists.map((storeIds) => {
    const list = [...storeIds].sort((a, b) => a - b).join(',');
    const fingerprint = createHash('md5').update(list).digest('hex');
    byFingerprint.set(fingerprint, `{${list}}`);
    return fingerprint;
  });
  await sendRows(
    db,
    [...byFingerprint],
    `INSERT INTO store_groups (fingerprint, store_ids)
     SELECT n.fingerprint, n.store_ids::int[]
     FROM unnest($1::uuid[], $2::text[]) AS n (fingerprint, store_ids)
     ON CONFLICT (fingerprint) DO NOTHING`,
    (row) => row,
  );
  const saved = await select<{ id: number; fingerprint: string }>(
    db,
    `SELECT id, replace(fingerprint::text, '-', '') AS fingerprint
     FROM store_groups WHERE fingerprint = ANY ($1::uuid[])`,
    [[...byFingerprint.keys()]],
  );
  const ids = new Map(saved.map((row) => [row.fingerprint, row.id]));
  return fingerprints.map((fingerprint) => ids.get(fingerprint) as number);
}
