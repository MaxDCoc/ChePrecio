// src/importers/shared/prices.ts
import { createHash } from 'crypto';
import { type Database, select, sendRows } from './database';
import { type CurrentPrice, diffPrices, type StorePrice } from './price-diff';

// Reemplaza los precios vigentes de una cadena por los de la fecha nueva.
// Los que siguen igual no se tocan. Va dentro de una transacción.
export async function replaceChainPrices(
  db: Database,
  options: {
    sourceId: number;
    chainId: number;
    date: string;
    // Fecha de la carga anterior: hasta ahí se vieron los precios viejos
    previousDate: string | null;
    prices: StorePrice[];
  },
): Promise<void> {
  const { sourceId, chainId, date, prices } = options;
  const lastSeen = options.previousDate ?? date;
  const unchanged = await findUnchanged(db, sourceId, prices);
  const current = await findChangedPrices(db, sourceId, chainId);
  const { close, regroup, history, add } = diffPrices(
    current,
    prices,
    unchanged,
  );

  const closing = [...close, ...regroup.map((row) => row.id)];
  await db.query(
    `UPDATE prices SET valid_to = GREATEST(valid_from, $2::date)
     WHERE id = ANY ($1::bigint[])`,
    [closing, lastSeen],
  );

  // Las reagrupadas se cierran y se reabren: si dos filas intercambian sus
  // sucursales, en el medio no pueden quedar las dos con el mismo grupo
  const newGroups = await saveStoreGroups(db, regroup);
  await sendRows(
    db,
    regroup.map((row, i) => ({ id: row.id, groupId: newGroups[i] })),
    `UPDATE prices p SET group_id = n.group_id, valid_to = NULL
     FROM unnest($1::bigint[], $2::int[]) AS n (id, group_id)
     WHERE p.id = n.id`,
    (row) => [row.id, row.groupId],
  );

  await insertPrices(
    db,
    sourceId,
    history.map((row) => ({
      ...row,
      validTo: row.validFrom > lastSeen ? row.validFrom : lastSeen,
    })),
  );
  await insertPrices(
    db,
    sourceId,
    add.map((row) => ({ ...row, validFrom: date, validTo: null })),
  );
}

// Suma precios sin tocar los demás. Si uno ya estaba, queda el que estaba.
export async function addPrices(
  db: Database,
  sourceId: number,
  prices: StorePrice[],
  date: string,
): Promise<void> {
  await insertPrices(
    db,
    sourceId,
    prices.map((price) => ({ ...price, validFrom: date, validTo: null })),
  );
}

// Cada día cambian unos 35.000 precios (6 MB) y ninguna pantalla muestra los
// viejos. Con más días, la base se pasa de los 500 MB gratis de Supabase.
const HISTORY_DAYS = 3;

// Borra los precios que dejaron de valer hace más de tres días
export async function removeOldHistory(
  db: Database,
  today: string,
): Promise<void> {
  await db.query(`DELETE FROM prices WHERE valid_to < $1::date - $2::int`, [
    today,
    HISTORY_DAYS,
  ]);
}

// Borra los grupos de sucursales que ya no usa ningún precio
export async function removeUnusedGroups(db: Database): Promise<void> {
  await db.query(
    `DELETE FROM store_groups g
     WHERE NOT EXISTS (SELECT 1 FROM prices p WHERE p.group_id = g.id)`,
  );
}

const listOf = (storeIds: number[]) =>
  [...storeIds].sort((a, b) => a - b).join(',');

const fingerprintOf = (storeIds: number[]) =>
  createHash('md5').update(listOf(storeIds)).digest('hex');

// Id del grupo de cada lista de sucursales. La misma lista se guarda una vez.
export async function saveStoreGroups(
  db: Database,
  rows: { storeIds: number[] }[],
): Promise<number[]> {
  const byFingerprint = new Map<string, string>();
  const fingerprints = rows.map(({ storeIds }) => {
    const fingerprint = fingerprintOf(storeIds);
    byFingerprint.set(fingerprint, `{${listOf(storeIds)}}`);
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

// La comparación se hace en la base y se trae solo lo distinto. Bajar todos
// los días los 970.000 precios vigentes se comería los 5 GB de descarga por
// mes del plan gratis de Supabase; subir datos no se cuenta.
// Devuelve los precios nuevos que ya estaban, iguales y en las mismas
// sucursales, y deja anotado en incoming_prices cuál es cada uno.
async function findUnchanged(
  db: Database,
  sourceId: number,
  prices: StorePrice[],
): Promise<Set<StorePrice>> {
  await db.query(
    `CREATE TEMP TABLE incoming_prices (
       position int, product_id bigint, group_id int, list_cents bigint,
       promo1_cents bigint, promo1_text text, promo2_cents bigint,
       promo2_text text, price_id bigint
     ) ON COMMIT DROP`,
  );
  await sendRows(
    db,
    prices.map((price, position) => ({ price, position })),
    `INSERT INTO incoming_prices
     SELECT n.position, n.product_id, g.id, n.list_cents, n.promo1_cents,
       n.promo1_text, n.promo2_cents, n.promo2_text
     FROM unnest($1::int[], $2::bigint[], $3::uuid[], $4::bigint[],
         $5::bigint[], $6::text[], $7::bigint[], $8::text[])
       AS n (position, product_id, fingerprint, list_cents, promo1_cents,
         promo1_text, promo2_cents, promo2_text)
     LEFT JOIN store_groups g ON g.fingerprint = n.fingerprint`,
    ({ price, position }) => [
      position,
      price.productId,
      fingerprintOf(price.storeIds),
      price.listCents,
      price.promo1Cents,
      price.promo1Text,
      price.promo2Cents,
      price.promo2Text,
    ],
  );
  await db.query('ANALYZE incoming_prices');
  await db.query(
    `UPDATE incoming_prices n SET price_id = p.id
     FROM prices p
     WHERE p.source_id = $1 AND p.valid_to IS NULL
       AND p.product_id = n.product_id AND p.group_id = n.group_id
       AND p.list_cents = n.list_cents
       AND p.promo1_cents IS NOT DISTINCT FROM n.promo1_cents
       AND p.promo1_text IS NOT DISTINCT FROM n.promo1_text
       AND p.promo2_cents IS NOT DISTINCT FROM n.promo2_cents
       AND p.promo2_text IS NOT DISTINCT FROM n.promo2_text`,
    [sourceId],
  );
  const changed = await select<{ position: number }>(
    db,
    'SELECT position FROM incoming_prices WHERE price_id IS NULL',
  );
  const unchanged = new Set(prices);
  for (const { position } of changed) unchanged.delete(prices[position]);
  return unchanged;
}

interface PriceRow {
  id: string;
  product_id: string;
  store_ids: number[];
  list_cents: string;
  promo1_cents: string | null;
  promo1_text: string | null;
  promo2_cents: string | null;
  promo2_text: string | null;
  url: string | null;
  valid_from: string;
}

// Los precios vigentes de la cadena que no están iguales en incoming_prices
async function findChangedPrices(
  db: Database,
  sourceId: number,
  chainId: number,
): Promise<CurrentPrice[]> {
  // Un grupo siempre es de una sola cadena: alcanza con mirar la primera
  const rows = await select<PriceRow>(
    db,
    `SELECT p.id, p.product_id, g.store_ids, p.list_cents, p.promo1_cents,
       p.promo1_text, p.promo2_cents, p.promo2_text, p.url,
       p.valid_from::text AS valid_from
     FROM prices p
     JOIN store_groups g ON g.id = p.group_id
     JOIN stores s ON s.id = g.store_ids[1]
     WHERE p.source_id = $1 AND p.valid_to IS NULL AND s.chain_id = $2
       AND NOT EXISTS (
         SELECT 1 FROM incoming_prices n WHERE n.price_id = p.id)`,
    [sourceId, chainId],
  );
  const toNumber = (cents: string | null) =>
    cents === null ? null : Number(cents);
  return rows.map((row) => ({
    id: row.id,
    productId: row.product_id,
    storeIds: row.store_ids,
    validFrom: row.valid_from,
    listCents: Number(row.list_cents),
    promo1Cents: toNumber(row.promo1_cents),
    promo1Text: row.promo1_text,
    promo2Cents: toNumber(row.promo2_cents),
    promo2Text: row.promo2_text,
    url: row.url,
  }));
}

async function insertPrices(
  db: Database,
  sourceId: number,
  prices: (StorePrice & { validFrom: string; validTo: string | null })[],
): Promise<void> {
  const groups = await saveStoreGroups(db, prices);
  await sendRows(
    db,
    prices.map((price, i) => ({ price, groupId: groups[i] })),
    `INSERT INTO prices (source_id, product_id, group_id, list_cents,
       promo1_cents, promo1_text, promo2_cents, promo2_text, url,
       valid_from, valid_to)
     SELECT ${sourceId}, n.* FROM unnest(
       $1::bigint[], $2::int[], $3::bigint[], $4::bigint[], $5::text[],
       $6::bigint[], $7::text[], $8::text[], $9::date[], $10::date[]) AS n
     ON CONFLICT (product_id, group_id, source_id) WHERE valid_to IS NULL
       DO NOTHING`,
    ({ price, groupId }) => [
      price.productId,
      groupId,
      price.listCents,
      price.promo1Cents,
      price.promo1Text,
      price.promo2Cents,
      price.promo2Text,
      price.url ?? null,
      price.validFrom,
      price.validTo,
    ],
  );
}
