// src/importers/online/online-importer.ts
import type { DataSource } from 'typeorm';
import { brandKey } from '../shared/brand';
import { saveCategories } from '../shared/categories';
import { findContent } from '../shared/content';
import {
  type Database,
  findSourceId,
  recordRun,
  select,
  sendRows,
} from '../shared/database';
import type { StorePrice } from '../shared/price-diff';
import { replaceChainPrices } from '../shared/prices';
import { saveProducts } from '../shared/products';
import {
  type ClassifiedOffer,
  classify,
  translateCategories,
} from './categories';
import { checkDevice, isDeviceName, modelIsEnough } from './durables';
import type { OnlineOffer } from './offer';

export interface StoreInfo {
  name: string;
  chain: string;
  url: string;
}

// Guarda lo que vende hoy una tienda online: productos, foto, categoría y
// precio. Todo o nada. Devuelve cuántos precios quedaron.
export async function saveOnlineStore(
  db: DataSource,
  store: StoreInfo,
  rawOffers: OnlineOffer[],
  date: string,
): Promise<number> {
  const offers = removeAbsurdPrices(
    rawOffers.map(classify).filter((offer) => offer !== null),
  );
  return db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, {
      name: store.name,
      kind: 'prices',
      url: store.url,
    });
    const chainId = await findChain(tx, store.chain);
    const storeId = await findOnlineStore(tx, chainId, store.name);

    const unique = new Map(offers.map((offer) => [codeOf(offer), offer]));
    await matchByModel(tx, chainId, [...unique.values()]);
    const productIds = await saveProducts(
      tx,
      [...unique].map(([code, offer]) => ({
        code,
        chainIds: offer.barcode ? [] : [chainId],
        name: offer.name,
        brand: offer.brand,
        // Los 8 kg de un lavarropas no son su contenido
        content:
          offer.kind === 'consumable' ? findContent(offer.name, 0, '') : null,
      })),
    );
    const idOf = new Map(
      [...unique.keys()].map((code, i) => [code, productIds[i]]),
    );
    const rows = offers.map((offer) => ({
      ...offer,
      productId: idOf.get(codeOf(offer)) as string,
    }));
    await describeProducts(tx, rows);

    const prices = cheapestPerProduct(rows, storeId);
    await replaceChainPrices(tx, {
      sourceId,
      chainId,
      date,
      previousDate: await findLastDate(tx, sourceId),
      prices,
    });
    await recordRun(tx, sourceId, date, rawOffers.length, prices.length);
    return prices.length;
  });
}

const MIN_TO_COMPARE = 10;

// Un lavasecarropas a $28.000 es un error de la tienda: afuera los aparatos
// que cuestan menos del 5% de lo normal en su categoría
function removeAbsurdPrices(offers: ClassifiedOffer[]): ClassifiedOffer[] {
  const devices = offers.filter((offer) => offer.isOwnCategory);
  const minimums = new Map<string, number>();
  for (const category of new Set(devices.map((offer) => offer.category))) {
    const cents = devices
      .filter((offer) => offer.category === category)
      .map(finalPrice)
      .sort((a, b) => a - b);
    if (cents.length >= MIN_TO_COMPARE) {
      minimums.set(category, cents[Math.floor(cents.length / 2)] * 0.05);
    }
  }
  return offers.filter(
    (offer) =>
      !offer.isOwnCategory ||
      finalPrice(offer) >= (minimums.get(offer.category) ?? 0),
  );
}

function finalPrice(offer: OnlineOffer): number {
  return offer.promo1Cents ?? offer.listCents;
}

// Deja registrado que una tienda no se pudo cargar
export async function recordFailure(
  db: DataSource,
  store: StoreInfo,
  date: string,
  error: string,
): Promise<void> {
  const sourceId = await findSourceId(db, {
    name: store.name,
    kind: 'prices',
    url: store.url,
  });
  await db.query(
    `INSERT INTO import_runs (source_id, data_date, status, error, finished_at)
     VALUES ($1, $2, 'failed', $3, now())`,
    [sourceId, date, error],
  );
}

// Sin código universal, el código propio vale solo en esa tienda.
// Lleva "web-" para no mezclarse con los códigos internos del SEPA.
function codeOf(offer: OnlineOffer): string {
  return offer.barcode ?? `web-${offer.storeCode}`;
}

async function findChain(db: Database, name: string): Promise<number> {
  const [found] = await select<{ id: number }>(
    db,
    'SELECT id FROM chains WHERE name = $1 ORDER BY id LIMIT 1',
    [name],
  );
  if (found) return found.id;
  const [added] = await select<{ id: number }>(
    db,
    'INSERT INTO chains (name) VALUES ($1) RETURNING id',
    [name],
  );
  return added.id;
}

async function findOnlineStore(
  db: Database,
  chainId: number,
  name: string,
): Promise<number> {
  const [found] = await select<{ id: number }>(
    db,
    'SELECT id FROM stores WHERE chain_id = $1 AND is_online',
    [chainId],
  );
  if (found) return found.id;
  const [added] = await select<{ id: number }>(
    db,
    `INSERT INTO stores (chain_id, name, is_online)
     VALUES ($1, $2, true) RETURNING id`,
    [chainId, name],
  );
  return added.id;
}

async function findLastDate(
  db: Database,
  sourceId: number,
): Promise<string | null> {
  const [{ date }] = await select<{ date: string | null }>(
    db,
    `SELECT max(data_date)::text AS date FROM import_runs
     WHERE source_id = $1 AND status = 'ok'`,
    [sourceId],
  );
  return date;
}

// Hay tiendas que no informan el código de barras de los electrodomésticos.
// Si otra ya cargó la misma marca y modelo, es el mismo producto.
async function matchByModel(
  db: Database,
  chainId: number,
  offers: ClassifiedOffer[],
): Promise<void> {
  await sendRows(
    db,
    offers.filter(
      (offer) => !offer.barcode && offer.model && modelIsEnough(offer.category),
    ),
    `INSERT INTO product_codes (code, chain_id, product_id)
     SELECT n.code, ${chainId}, min(p.id)
     FROM unnest($1::text[], $2::text[], $3::text[]) AS n (code, brand, model)
     JOIN brands b ON b.key = n.brand
     JOIN products p ON p.brand_id = b.id AND p.model = n.model
     GROUP BY n.code
     ON CONFLICT DO NOTHING`,
    (offer) => [`web-${offer.storeCode}`, brandKey(offer.brand), offer.model],
  );
}

type SavedOffer = ClassifiedOffer & { productId: string };

// Completa nombre, foto, categoría, modelo y contenido. El SEPA manda nombres como
// "GALL OREO X118": se cambian por los de la primera tienda que lo tenga. La
// categoría de una tienda reemplaza a la que se había deducido del nombre.
async function describeProducts(
  db: Database,
  offers: SavedOffer[],
): Promise<void> {
  const current = new Map(
    (
      await select<{ id: string; category: string }>(
        db,
        `SELECT p.id, c.name AS category FROM products p
         JOIN categories c ON c.id = p.category_id
         WHERE p.id = ANY ($1::bigint[]) AND NOT p.category_is_estimated`,
        [offers.map((offer) => offer.productId)],
      )
    ).map((row) => [row.id, row.category]),
  );
  const existing = await select<{ name: string }>(
    db,
    'SELECT name FROM categories',
  );
  const translations = translateCategories(
    offers.map((offer) => ({
      ...offer,
      current: current.get(offer.productId) ?? null,
    })),
    existing.map((row) => row.name).filter((name) => !isDeviceName(name)),
  );
  const nameOf = (offer: SavedOffer) => {
    if (offer.isOwnCategory) return offer.category;
    const name = translations.get(offer.category);
    // Aunque los demás de su categoría sean televisores, el soporte no lo es
    const isWrong =
      name && isDeviceName(name) && checkDevice(name, offer.name) !== 'device';
    return isWrong ? undefined : name;
  };

  const ids = await saveUsedCategories(db, offers, nameOf);

  const once = new Map(offers.map((offer) => [offer.productId, offer]));
  await sendRows(
    db,
    [...once.values()],
    `UPDATE products p SET
       name = CASE WHEN p.image_url IS NULL THEN n.name ELSE p.name END,
       image_url = COALESCE(p.image_url, n.image_url),
       category_id = CASE WHEN p.category_is_estimated
         THEN COALESCE(n.category_id, p.category_id)
         ELSE COALESCE(p.category_id, n.category_id) END,
       category_is_estimated =
         p.category_is_estimated AND n.category_id IS NULL,
       model = COALESCE(p.model, n.model),
       content_amount = CASE WHEN n.is_device THEN NULL
         WHEN p.image_url IS NULL AND n.amount IS NOT NULL THEN n.amount
         ELSE p.content_amount END,
       content_unit = CASE WHEN n.is_device THEN NULL
         WHEN p.image_url IS NULL AND n.amount IS NOT NULL THEN n.unit
         ELSE p.content_unit END,
       updated_at = now()
     FROM unnest($1::bigint[], $2::text[], $3::text[], $4::int[], $5::text[],
         $6::boolean[], $7::numeric[], $8::text[])
       AS n (id, name, image_url, category_id, model, is_device, amount, unit)
     WHERE p.id = n.id
       AND ((p.image_url IS NULL AND n.image_url IS NOT NULL)
         OR (n.category_id IS NOT NULL
           AND (p.category_id IS NULL OR p.category_is_estimated))
         OR (p.model IS NULL AND n.model IS NOT NULL))`,
    (offer) => {
      const content =
        offer.kind === 'consumable' ? findContent(offer.name, 0, '') : null;
      return [
        offer.productId,
        offer.name,
        offer.imageUrl,
        ids.get(nameOf(offer) ?? '') ?? null,
        offer.model,
        offer.isOwnCategory,
        content?.amount ?? null,
        content?.unit ?? null,
      ];
    },
  );
}

// Una categoría es de lo que se consume o de lo que dura según la mayoría de
// sus productos: un shampoo perdido en "Decoración" no cambia a los demás
async function saveUsedCategories(
  db: Database,
  offers: SavedOffer[],
  nameOf: (offer: SavedOffer) => string | undefined,
): Promise<Map<string, number>> {
  // Suma uno por cada durable y resta uno por cada consumible
  const balance = new Map<string, number>();
  for (const offer of offers) {
    const name = nameOf(offer);
    if (!name) continue;
    const vote = offer.kind === 'durable' ? 1 : -1;
    balance.set(name, (balance.get(name) ?? 0) + vote);
  }
  const names = [...balance.keys()];
  const isDurable = (name: string) => (balance.get(name) ?? 0) > 0;
  const durables = await saveCategories(db, names.filter(isDurable), 'durable');
  const consumables = await saveCategories(
    db,
    names.filter((name) => !isDurable(name)),
    'consumable',
  );
  return new Map([...durables, ...consumables]);
}

// Una tienda puede publicar dos veces el mismo producto: vale el más barato
function cheapestPerProduct(
  offers: SavedOffer[],
  storeId: number,
): StorePrice[] {
  const best = new Map<string, SavedOffer>();
  for (const offer of offers) {
    const other = best.get(offer.productId);
    if (!other || finalPrice(offer) < finalPrice(other)) {
      best.set(offer.productId, offer);
    }
  }
  return [...best.values()].map((offer) => ({
    productId: offer.productId,
    storeIds: [storeId],
    listCents: offer.listCents,
    promo1Cents: offer.promo1Cents,
    promo1Text: offer.promo1Text,
    promo2Cents: offer.promo2Cents,
    promo2Text: offer.promo2Text,
    url: offer.url,
  }));
}
