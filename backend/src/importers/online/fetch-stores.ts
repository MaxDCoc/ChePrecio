// src/importers/online/fetch-stores.ts
import { mkdir, readFile, writeFile } from 'fs/promises';
import { join } from 'path';
import { type Database, select } from '../shared/database';
import { isUniversalCode } from '../shared/product-code';
import type { OnlineOffer } from './offer';
import type { OnlineStore } from './stores';

export interface FetchedStore {
  store: OnlineStore;
  offers: OnlineOffer[] | null;
  error: string | null;
}

// Baja las tiendas todas a la vez, con pocos pedidos por tienda.
// Si una falla, las demás siguen.
// Con una carpeta, guarda lo que bajó: si se corta, no empieza de cero.
export async function fetchStores(
  db: Database,
  stores: OnlineStore[],
  folder?: string,
  onDone: (result: FetchedStore) => void = () => {},
): Promise<FetchedStore[]> {
  const codes = await findKnownCodes(db);
  if (folder) await mkdir(folder, { recursive: true });
  return Promise.all(
    stores.map(async (store) => {
      const result = await fetchStore(store, codes, folder);
      onDone(result);
      return result;
    }),
  );
}

async function fetchStore(
  store: OnlineStore,
  codes: string[],
  folder?: string,
): Promise<FetchedStore> {
  const file = folder && join(folder, `${store.name}.json`);
  try {
    const saved = file && (await readFile(file, 'utf8').catch(() => null));
    if (saved) {
      return { store, offers: JSON.parse(saved) as OnlineOffer[], error: null };
    }
    const offers = await store.fetch(codes);
    if (offers.length === 0) throw new Error('no devolvió ningún producto');
    if (file) await writeFile(file, JSON.stringify(offers));
    return { store, offers, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { store, offers: null, error: message };
  }
}

// Los códigos de barras de lo que hoy se vende en algún lado
async function findKnownCodes(db: Database): Promise<string[]> {
  const rows = await select<{ code: string }>(
    db,
    `SELECT c.code FROM product_codes c
     WHERE c.chain_id IS NULL AND EXISTS (
       SELECT 1 FROM prices p
       WHERE p.product_id = c.product_id AND p.valid_to IS NULL)
     ORDER BY c.code`,
  );
  return rows.map((row) => row.code).filter(isUniversalCode);
}
