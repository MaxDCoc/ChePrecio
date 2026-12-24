// src/importers/shared/speed.ts
import type { Database } from './database';

// Lo que lee la búsqueda. Entra en la memoria de la base (224 MB).
const SEARCHED = [
  'store_groups_pkey',
  'store_groups_stores',
  'store_groups',
  'products_brand',
  'products_name_search',
  'products',
  'product_summaries_pkey',
  'product_summaries',
  'prices_current',
];

// Ordena los precios después de una carga. Sin esto, el índice tiene que
// confirmar en la tabla cada precio que cambió. No va en una transacción.
export async function tidyPrices(db: Database): Promise<void> {
  await db.query('VACUUM (ANALYZE) prices');
}

// Deja en memoria lo que usa la búsqueda. Si no, la primera persona que busca
// una palabra espera a que se lea del disco.
export async function warmSearch(db: Database): Promise<void> {
  await db.query(
    'SELECT pg_prewarm(name::regclass) FROM unnest($1::text[]) AS name',
    [SEARCHED],
  );
}
