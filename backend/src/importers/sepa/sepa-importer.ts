// src/importers/sepa/sepa-importer.ts
import type { DataSource } from 'typeorm';
import { findShortages } from '../branches/branches-importer';
import { findContent } from '../shared/content';
import { findSourceId, select, sendRows } from '../shared/database';
import { replaceChainPrices } from '../shared/prices';
import { saveProducts } from '../shared/products';
import { refreshDeals } from '../shared/deals';
import { makeRoom, tidyPrices, warmSearch } from '../shared/speed';
import { refreshSummaries } from '../shared/summaries';
import { PriceCollector } from './price-collector';
import { chainName, importOrder } from './sepa-chains';
import {
  parseChains,
  parseDataDate,
  parseName,
  parseStores,
  type SepaChain,
  type SepaStore,
} from './sepa-parser';
import { type OpenZip, openZip, readLines } from './zip';

export interface ChainResult {
  chain: string;
  dataDate: string;
  status: 'ok' | 'skipped' | 'failed';
  rowsRead: number;
  rowsSaved: number;
  detail?: string;
}

interface SavedChain extends SepaChain {
  id: number;
}

// Una cadena que no actualiza hace más de esto no tiene precios vigentes
const MAX_AGE_DAYS = 30;
const DAY_MS = 86_400_000;

export const SEPA = {
  name: 'SEPA',
  kind: 'prices',
  url: 'https://datos.produccion.gob.ar/dataset/sepa-precios',
  license: 'CC BY 4.0',
};

// Carga un ZIP diario del SEPA: todas las cadenas, banderas y sucursales
export async function importSepa(
  db: DataSource,
  zipPath: string,
  onResult: (result: ChainResult) => void = () => {},
): Promise<ChainResult[]> {
  const sourceId = await findSourceId(db, SEPA);
  const zip = await openZip(zipPath);
  try {
    const files = zip.entries
      .flatMap((entry) => {
        const match = /comercio-sepa-(\d+)_(\d{4}-\d{2}-\d{2})/.exec(
          entry.fileName,
        );
        return match
          ? [{ entry, comercio: Number(match[1]), fileDate: match[2] }]
          : [];
      })
      .sort((a, b) => importOrder(a.comercio) - importOrder(b.comercio));

    const results: ChainResult[] = [];
    for (const { entry, fileDate } of files) {
      const inner = await openZip(await zip.readAll(entry));
      const loaded = await importComercio(db, inner, sourceId, fileDate);
      inner.close();
      results.push(...loaded);
      loaded.forEach(onResult);
      // Cada cadena deja lugar para la que sigue
      if (loaded.some((result) => result.status === 'ok')) {
        await makeRoom(db, fileDate);
      }
    }
    await refreshSummaries(db);
    await refreshDeals(db);
    await tidyPrices(db);
    await warmSearch(db);
    return results;
  } finally {
    zip.close();
  }
}

// Un archivo trae un comercio con una o varias banderas:
// Jumbo, Disco y Vea vienen juntos, igual que los formatos de Carrefour
async function importComercio(
  db: DataSource,
  zip: OpenZip,
  sourceId: number,
  fileDate: string,
): Promise<ChainResult[]> {
  const file = (name: string) => {
    const entry = zip.entries.find((e) => e.fileName.endsWith(name));
    if (!entry) throw new Error(`Falta ${name} en el archivo de la cadena`);
    return entry;
  };
  const readText = async (name: string) =>
    (await zip.readAll(file(name))).toString('utf8');

  const comercioText = await readText('comercio.csv');
  const dataDate = parseDataDate(comercioText) ?? fileDate;
  const stores = parseStores(await readText('sucursales.csv'));
  // Algunas cadenas declaran banderas que ya no tienen ningún local
  const active = new Set(stores.map((store) => store.bandera));
  const chains = await saveChains(
    db,
    parseChains(comercioText).filter((chain) => active.has(chain.bandera)),
  );
  const result = (
    chain: SavedChain,
    status: ChainResult['status'],
    detail?: string,
  ): ChainResult => ({
    chain: chain.name,
    dataDate,
    status,
    rowsRead: 0,
    rowsSaved: 0,
    detail,
  });

  const age = (Date.parse(fileDate) - Date.parse(dataDate)) / DAY_MS;
  if (age > MAX_AGE_DAYS) {
    return chains.map((chain) =>
      result(chain, 'skipped', `sin actualizar desde ${dataDate}`),
    );
  }

  const lastDates = await findLastDates(db, sourceId, chains);
  const pending = chains.filter(
    (chain) => (lastDates.get(chain.id) ?? '') < dataDate,
  );
  const skipped = chains
    .filter((chain) => !pending.includes(chain))
    .map((chain) =>
      result(chain, 'skipped', `ya estaba cargado ${lastDates.get(chain.id)}`),
    );
  if (pending.length === 0) return skipped;

  const runIds = await startRuns(db, sourceId, pending, dataDate);
  const done: ChainResult[] = [];
  const finished = new Set<number>();
  try {
    const collector = new PriceCollector();
    for await (const lines of readLines(
      await zip.read(file('productos.csv')),
    )) {
      for (const line of lines) collector.add(line);
    }
    checkBanderas(collector, chains);

    const storeIds = await saveStores(db, chains, stores, collector);
    const productIds = await saveCollectedProducts(db, chains, collector);

    for (const chain of pending) {
      const variants = collector.variantsOf(chain.bandera);
      // Sin precios es un archivo incompleto, no un local vacío: se
      // conservan los anteriores y se sigue con las demás banderas
      if (variants.length === 0) {
        const message = 'el archivo no trae precios';
        await failRuns(db, [runIds.get(chain.id) as string], message);
        done.push(result(chain, 'failed', message));
        finished.add(chain.id);
        continue;
      }
      const rowsRead = collector.banderas.get(chain.bandera)?.rowsRead ?? 0;
      const rowsSaved = variants.reduce((n, v) => n + v.sucursales.length, 0);

      // Hay cadenas que informan precios de cosas que ahí no venden
      const shortages = await findShortages(db, chain.id);
      await db.transaction(async (tx) => {
        await replaceChainPrices(tx, {
          sourceId,
          chainId: chain.id,
          date: dataDate,
          previousDate: lastDates.get(chain.id) ?? null,
          prices: variants
            .map(({ product, sucursales, ...price }) => {
              const productId = productIds[product];
              const missing = shortages.get(productId);
              return {
                ...price,
                productId,
                storeIds: sucursales
                  .map((id) => storeIds.get(`${chain.bandera}/${id}`) as number)
                  .filter((id) => !missing?.has(id)),
              };
            })
            .filter((price) => price.storeIds.length > 0),
        });
        await tx.query(
          `UPDATE import_runs SET status = 'ok', rows_read = $2,
             rows_saved = $3, finished_at = now() WHERE id = $1`,
          [runIds.get(chain.id), rowsRead, rowsSaved],
        );
      });
      done.push({ ...result(chain, 'ok'), rowsRead, rowsSaved });
      finished.add(chain.id);
    }
    return [...done, ...skipped];
  } catch (error) {
    // Se registra y se sigue con las demás cadenas: los precios que ya
    // estaban siguen vigentes con su fecha anterior
    const message = error instanceof Error ? error.message : String(error);
    await failRuns(db, [...runIds.values()], message);
    const unfinished = pending.filter((chain) => !finished.has(chain.id));
    return [
      ...done,
      ...unfinished.map((chain) => result(chain, 'failed', message)),
      ...skipped,
    ];
  }
}

async function saveChains(
  db: DataSource,
  chains: SepaChain[],
): Promise<SavedChain[]> {
  const saved: SavedChain[] = [];
  for (const chain of chains) {
    const name = chainName(chain.comercio, chain.bandera, chain.name);
    const [{ id }] = await select<{ id: number }>(
      db,
      `INSERT INTO chains (name, sepa_comercio, sepa_bandera)
       VALUES ($1, $2, $3)
       ON CONFLICT (sepa_comercio, sepa_bandera) DO UPDATE SET name = excluded.name
       RETURNING id`,
      [name, chain.comercio, chain.bandera],
    );
    saved.push({ ...chain, name, id });
  }
  return saved;
}

async function findLastDates(
  db: DataSource,
  sourceId: number,
  chains: SavedChain[],
): Promise<Map<number, string>> {
  const rows = await select<{ chain_id: number; date: string }>(
    db,
    `SELECT chain_id, max(data_date)::text AS date FROM import_runs
     WHERE source_id = $1 AND chain_id = ANY ($2) AND status = 'ok'
     GROUP BY chain_id`,
    [sourceId, chains.map((chain) => chain.id)],
  );
  return new Map(rows.map((row) => [row.chain_id, row.date]));
}

async function startRuns(
  db: DataSource,
  sourceId: number,
  chains: SavedChain[],
  dataDate: string,
): Promise<Map<number, string>> {
  const rows = await select<{ id: string; chain_id: number }>(
    db,
    `INSERT INTO import_runs (source_id, chain_id, data_date)
     SELECT $1, unnest($2::int[]), $3 RETURNING id, chain_id`,
    [sourceId, chains.map((chain) => chain.id), dataDate],
  );
  return new Map(rows.map((row) => [row.chain_id, row.id]));
}

async function failRuns(db: DataSource, ids: string[], message: string) {
  await db.query(
    `UPDATE import_runs SET status = 'failed', error = $2, finished_at = now()
     WHERE id = ANY ($1) AND status = 'running'`,
    [ids, message],
  );
}

function checkBanderas(collector: PriceCollector, chains: SavedChain[]) {
  const known = new Set(chains.map((chain) => chain.bandera));
  const unknown = [...collector.banderas.keys()].filter((b) => !known.has(b));
  if (unknown.length > 0) {
    throw new Error(`Precios de banderas desconocidas: ${unknown.join(', ')}`);
  }
}

// Devuelve el id de cada sucursal con la clave "bandera/sucursal"
async function saveStores(
  db: DataSource,
  chains: SavedChain[],
  stores: SepaStore[],
  collector: PriceCollector,
): Promise<Map<string, number>> {
  const byKey = new Map<string, SepaStore>();
  for (const store of stores) {
    byKey.set(`${store.bandera}/${store.sucursal}`, store);
  }
  // Hay precios de sucursales que la cadena no describe: se guardan igual,
  // sin dirección, para no perder esos precios
  for (const [bandera, { variants }] of collector.banderas) {
    for (const { sucursales } of variants.values()) {
      for (const sucursal of sucursales) {
        const key = `${bandera}/${sucursal}`;
        if (byKey.has(key)) continue;
        byKey.set(key, {
          bandera,
          sucursal,
          name: `Sucursal ${sucursal}`,
          address: null,
          locality: null,
          province: null,
          lat: null,
          lng: null,
        });
      }
    }
  }

  const chainIds = new Map(chains.map((chain) => [chain.bandera, chain.id]));
  await sendRows(
    db,
    [...byKey.values()].filter((store) => chainIds.has(store.bandera)),
    `INSERT INTO stores (chain_id, sepa_sucursal, name, address, locality, province, lat, lng)
     SELECT * FROM unnest($1::int[], $2::int[], $3::text[], $4::text[],
       $5::text[], $6::text[], $7::float8[], $8::float8[])
     ON CONFLICT (chain_id, sepa_sucursal) DO UPDATE SET
       name = excluded.name, address = excluded.address,
       locality = excluded.locality, province = excluded.province,
       lat = excluded.lat, lng = excluded.lng`,
    (store) => [
      chainIds.get(store.bandera),
      store.sucursal,
      store.name,
      store.address,
      store.locality,
      store.province,
      store.lat,
      store.lng,
    ],
  );
  const saved = await select<{ id: number; bandera: number; sucursal: number }>(
    db,
    `SELECT s.id, c.sepa_bandera AS bandera, s.sepa_sucursal AS sucursal
     FROM stores s JOIN chains c ON c.id = s.chain_id
     WHERE c.id = ANY ($1) AND s.sepa_sucursal IS NOT NULL`,
    [chains.map((chain) => chain.id)],
  );
  return new Map(
    saved.map((row) => [`${row.bandera}/${row.sucursal}`, row.id]),
  );
}

function saveCollectedProducts(
  db: DataSource,
  chains: SavedChain[],
  collector: PriceCollector,
): Promise<string[]> {
  const chainIds = new Map(chains.map((chain) => [chain.bandera, chain.id]));
  const products = collector.products.map((product) => {
    const name = parseName(product.name) || product.code;
    return {
      code: product.code,
      chainIds: product.universal
        ? []
        : [...product.banderas].map((b) => chainIds.get(b) as number),
      name,
      sepaName: name,
      brand: product.brand,
      content: findContent(name, Number(product.amount), product.unit),
    };
  });
  return db.transaction((tx) => saveProducts(tx, products));
}
