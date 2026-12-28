// src/importers/shared/speed.ts
import type { Database } from './database';
import { removeOldHistory, removeUnusedGroups } from './prices';

// Lo que leen la búsqueda y el inicio: unos 200 MB, casi toda la memoria de la
// base. Lo que entra primero es lo primero que se saca si falta lugar, así que
// al final van las sucursales, que se leen en todas las búsquedas.
const SEARCHED = [
  'deals_pkey',
  'deals',
  'products_pkey',
  'products_brand',
  'product_summaries_pkey',
  'product_summaries',
  'products',
  'products_name_search',
  'prices_current',
  'store_groups_pkey',
  'store_groups_stores',
  'store_groups',
];

// Ordena los precios después de una carga. Sin esto, el índice tiene que
// confirmar en la tabla cada precio que cambió. No va en una transacción.
export async function tidyPrices(db: Database): Promise<void> {
  await db.query('VACUUM (ANALYZE) prices, store_groups');
}

// Hace lugar antes de una carga: lo nuevo ocupa el espacio de lo viejo. Si se
// borrara después, la base crecería de más, y el plan gratis es de 500 MB.
export async function makeRoom(db: Database, today: string): Promise<void> {
  await removeOldHistory(db, today);
  await removeUnusedGroups(db);
  await tidyPrices(db);
}

// Deja en memoria lo que usa la búsqueda. Si no, la primera persona que busca
// una palabra espera a que se lea del disco.
export async function warmSearch(db: Database): Promise<void> {
  for (const name of SEARCHED) {
    await db.query('SELECT pg_prewarm($1::regclass)', [name]);
  }
}
