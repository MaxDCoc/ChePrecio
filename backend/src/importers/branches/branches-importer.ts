// src/importers/branches/branches-importer.ts
import type { DataSource } from 'typeorm';
import { type Database, select, sendRows } from '../shared/database';
import { saveStoreGroups } from '../shared/prices';
import { isUniversalCode } from '../shared/product-code';
import { type BranchWeb, fetchBranchStock } from './branch-stock';

interface Reported {
  productId: string;
  codes: string[];
  stores: { id: number; branch: number; chainId: number }[];
}

export interface BranchCheck {
  // Productos que las cadenas solo informan por sucursal
  checked: number;
  // De esos, los que no se venden en ninguna de las que los informan
  nowhere: number;
  // Precios que se sacaron o quedaron en menos sucursales
  changed: number;
}

// Saca los precios por sucursal de lo que la web de la cadena dice que ahí no
// hay. Revisa solo lo que no se vende en su tienda online: lo demás se
// encuentra seguro. Queda anotado para que el SEPA no lo traiga de nuevo.
export async function checkBranches(
  db: DataSource,
  web: BranchWeb,
): Promise<BranchCheck> {
  const chains = await select<{ id: number }>(
    db,
    'SELECT id FROM chains WHERE name = ANY ($1::text[])',
    [web.chains],
  );
  const chainIds = chains.map(({ id }) => id);
  const reported = await findReported(db, chainIds);
  if (reported.length === 0) return { checked: 0, nowhere: 0, changed: 0 };

  const places = new Map<string, Set<number>>();
  for (const { codes, stores } of reported) {
    for (const code of codes) {
      const branches = places.get(code) ?? new Set();
      stores.forEach(({ branch }) => branches.add(branch));
      places.set(code, branches);
    }
  }
  const stock = await fetchBranchStock(web, places);
  // Una cadena sin ninguna sucursal en la web (Carrefour Express) no se toca:
  // vende cosas propias que la web no tiene
  const onWeb = new Set(
    reported.flatMap(({ stores }) =>
      stores
        .filter(({ branch }) => stock.branches.has(branch))
        .map(({ chainId }) => chainId),
    ),
  );
  let nowhere = 0;
  const shortages = reported.flatMap(({ productId, codes, stores }) => {
    const ask = (branch: number) => {
      const found = codes.map((code) => stock.find(code, branch));
      if (found.includes('yes')) return 'yes';
      return found.includes('unknown') ? 'unknown' : 'no';
    };
    // Si no está en ninguna de las que lo informan, tampoco en las que no están
    // en la web. Si solo lo informan esas, alcanza con que la web no lo tenga.
    const known = stores
      .map(({ branch }) => branch)
      .filter((branch) => stock.branches.has(branch));
    const isGone = (known.length > 0 ? known : [...stock.branches]).every(
      (branch) => ask(branch) === 'no',
    );
    const missing = stores.filter(({ branch, chainId }) =>
      stock.branches.has(branch)
        ? ask(branch) === 'no'
        : isGone && onWeb.has(chainId),
    );
    if (missing.length === stores.length) nowhere++;
    return chainIds.flatMap((chainId) => {
      const storeIds = missing
        .filter((store) => store.chainId === chainId)
        .map(({ id }) => id);
      return storeIds.length > 0 ? [{ productId, chainId, storeIds }] : [];
    });
  });

  const changed = await db.transaction(async (tx) => {
    await tx.query(
      'DELETE FROM branch_shortages WHERE chain_id = ANY ($1::int[])',
      [chainIds],
    );
    await sendRows(
      tx,
      shortages,
      `INSERT INTO branch_shortages (chain_id, product_id, store_ids)
       SELECT n.chain_id, n.product_id, n.store_ids::int[]
       FROM unnest($1::int[], $2::bigint[], $3::text[])
         AS n (chain_id, product_id, store_ids)`,
      ({ chainId, productId, storeIds }) => [
        chainId,
        productId,
        `{${storeIds.join(',')}}`,
      ],
    );
    return removeShortages(tx, chainIds);
  });
  return { checked: reported.length, nowhere, changed };
}

// Todas a la vez. Si una web no contesta, queda lo que se sabía de ayer.
export async function checkAllBranches(
  db: DataSource,
  webs: BranchWeb[],
): Promise<void> {
  await Promise.all(
    webs.map(async (web) => {
      try {
        const { checked, nowhere, changed } = await checkBranches(db, web);
        console.log(
          `ok      Sucursales de ${web.name}: ${checked} productos revisados, ` +
            `${nowhere} no están en ninguna, ${changed} precios corregidos`,
        );
      } catch (error) {
        console.log(
          `::warning::No se revisaron las sucursales de ${web.name}: ${String(error)}`,
        );
      }
    }),
  );
}

// Dónde no hay cada producto de una cadena
export async function findShortages(
  db: Database,
  chainId: number,
): Promise<Map<string, Set<number>>> {
  const rows = await select<{ productId: string; storeIds: number[] }>(
    db,
    `SELECT product_id AS "productId", store_ids AS "storeIds"
     FROM branch_shortages WHERE chain_id = $1`,
    [chainId],
  );
  return new Map(
    rows.map(({ productId, storeIds }) => [productId, new Set(storeIds)]),
  );
}

// Lo que las cadenas informan por sucursal y no venden en su web, junto
// con lo que ya se había sacado: puede haber vuelto
async function findReported(
  db: Database,
  chainIds: number[],
): Promise<Reported[]> {
  const rows = await select<Reported>(
    db,
    `WITH current AS (
       SELECT p.product_id, g.store_ids, s.is_online
       FROM prices p JOIN store_groups g ON g.id = p.group_id
       JOIN stores s ON s.id = g.store_ids[1]
       WHERE p.valid_to IS NULL AND s.chain_id = ANY ($1::int[])
     ), places AS (
       SELECT product_id, unnest(store_ids) AS store_id
       FROM current WHERE NOT is_online
       UNION
       SELECT product_id, unnest(store_ids)
       FROM branch_shortages WHERE chain_id = ANY ($1::int[])
     )
     SELECT l.product_id AS "productId", c.codes,
       json_agg(json_build_object(
         'id', s.id, 'branch', s.sepa_sucursal, 'chainId', s.chain_id))
         AS stores
     FROM places l JOIN stores s ON s.id = l.store_id
     JOIN LATERAL (
       SELECT array_agg(code) AS codes FROM product_codes
       WHERE product_id = l.product_id AND (chain_id IS NULL OR chain_id = ANY ($1::int[]))
     ) c ON c.codes IS NOT NULL
     WHERE NOT EXISTS (
       SELECT 1 FROM current o WHERE o.product_id = l.product_id AND o.is_online)
     GROUP BY l.product_id, c.codes`,
    [chainIds],
  );
  return rows
    .map((row) => ({
      ...row,
      codes: row.codes.filter(isBarcode),
    }))
    .filter(({ codes }) => codes.length > 0);
}

// Hay códigos de barras de 12 números que la cadena manda sin el 0 de adelante
const isBarcode = (code: string) =>
  isUniversalCode(code) || (code.length === 11 && isUniversalCode(`0${code}`));

async function removeShortages(
  db: Database,
  chainIds: number[],
): Promise<number> {
  const rows = await select<{ id: string; storeIds: number[] }>(
    db,
    `SELECT p.id, ARRAY(
         SELECT unnest(g.store_ids) EXCEPT SELECT unnest(b.store_ids)
       ) AS "storeIds"
     FROM branch_shortages b
     JOIN prices p ON p.product_id = b.product_id AND p.valid_to IS NULL
     JOIN store_groups g ON g.id = p.group_id
     WHERE b.chain_id = ANY ($1::int[]) AND g.store_ids && b.store_ids`,
    [chainIds],
  );
  const gone = rows.filter(({ storeIds }) => storeIds.length === 0);
  await db.query(
    `UPDATE prices SET valid_to = GREATEST(valid_from, current_date)
     WHERE id = ANY ($1::bigint[])`,
    [gone.map(({ id }) => id)],
  );
  const left = rows.filter(({ storeIds }) => storeIds.length > 0);
  const groups = await saveStoreGroups(db, left);
  await sendRows(
    db,
    left.map(({ id }, i) => ({ id, groupId: groups[i] })),
    `UPDATE prices p SET group_id = n.group_id
     FROM unnest($1::bigint[], $2::int[]) AS n (id, group_id)
     WHERE p.id = n.id`,
    ({ id, groupId }) => [id, groupId],
  );
  return rows.length;
}
