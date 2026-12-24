// src/importers/online/vtex.ts
import {
  fetchOnce,
  fetchPage,
  fetchText,
  inParallel,
  retry,
} from '../shared/http';
import { isUniversalCode, normalizeCode } from '../shared/product-code';
import { cleanText } from '../shared/text';
import { type CategoryNode, findDurableBranches } from './durables';
import type { OnlineOffer } from './offer';
import { readPrice, type VtexOffer } from './vtex-price';

// VTEX es la plataforma que usan casi todas las tiendas online argentinas:
// el mismo catálogo público para todas, cambia solo la dirección.

export interface VtexProduct {
  brand?: string;
  productName: string;
  categories: string[];
  link: string;
  Modelo?: string[];
  items: {
    itemId: string;
    nameComplete?: string;
    ean?: string;
    images?: { imageUrl: string }[];
    sellers: { commertialOffer: VtexOffer }[];
  }[];
}

const PAGE = 50;
// Pedidos a la vez a una misma tienda
const AT_ONCE = 2;
// VTEX no deja pasar de acá en una misma búsqueda
const MAX_RESULTS = 2500;

export async function fetchByCodes(
  host: string,
  codes: string[],
): Promise<OnlineOffer[]> {
  const asked = new Set(codes);
  const batches: string[][] = [];
  for (let start = 0; start < codes.length; start += PAGE) {
    batches.push(codes.slice(start, start + PAGE));
  }
  const pages = await inParallel(batches, AT_ONCE, async (batch) => {
    // Las tiendas guardan el código con sus ceros adelante
    const filters = batch.map(
      (code) => `fq=alternateIds_Ean:${code.padStart(8, '0')}`,
    );
    // Cada producto trae muchísimo más de lo que hace falta: se achica acá,
    // página por página, para no llenar la memoria
    const page = await search(host, filters.join('&'), 0);
    return page.flatMap(readVtexProduct);
  });
  return pages
    .flat()
    .filter((offer) => offer.barcode !== null && asked.has(offer.barcode));
}

export async function fetchDurables(host: string): Promise<OnlineOffer[]> {
  const tree = await fetchText(
    `https://${host}/api/catalog_system/pub/category/tree/4`,
  );
  const branches = findDurableBranches(
    JSON.parse(tree ?? '[]') as CategoryNode[],
  );
  const pages = await inParallel(branches, AT_ONCE, async (branch) => {
    const offers: OnlineOffer[] = [];
    for (let from = 0; from < MAX_RESULTS; from += PAGE) {
      const page = await search(host, `fq=C:${branch}`, from);
      offers.push(...page.flatMap(readVtexProduct));
      if (page.length < PAGE) break;
    }
    return offers;
  });
  return pages.flat();
}

export interface CatalogOptions {
  // Solo estas secciones: un supermercado también vende ropa y muebles
  sections?: RegExp;
  // Pide solo lo que tiene stock. No todas las tiendas lo saben responder.
  onlyInStock?: boolean;
}

// Todo lo que vende una tienda, no solo lo que ya conocemos: así entran los
// productos que no están en ningún supermercado
export async function fetchCatalog(
  host: string,
  { sections, onlyInStock = false }: CatalogOptions = {},
): Promise<OnlineOffer[]> {
  const tree = JSON.parse(
    (await fetchText(
      `https://${host}/api/catalog_system/pub/category/tree/4`,
    )) ?? '[]',
  ) as CategoryNode[];
  const stock = onlyInStock ? '&fq=isAvailablePerSalesChannel_1:1' : '';
  const byCode = new Map<string, OnlineOffer>();
  const save = (products: VtexProduct[]) => {
    for (const offer of products.flatMap(readVtexProduct)) {
      byCode.set(offer.storeCode, offer);
    }
  };

  // Primero se cuenta cuánto hay en cada sección. Si pasa el máximo, se entra
  // en las que tiene adentro.
  const rest: { filter: string; from: number }[] = [];
  let level = tree
    .filter(({ name }) => !sections || sections.test(name))
    .map((node) => ({ node, branch: `/${node.id}/` }));
  while (level.length > 0) {
    const inside = await inParallel(level, AT_ONCE, async (item) => {
      const filter = `fq=C:${item.branch}${stock}`;
      const { products, total } = await searchWithTotal(host, filter);
      save(products);
      if (total > MAX_RESULTS && item.node.children.length > 0) {
        return item.node.children.map((node) => ({
          node,
          branch: `${item.branch}${node.id}/`,
        }));
      }
      const last = Math.min(total, MAX_RESULTS);
      for (let from = PAGE; from < last; from += PAGE) {
        rest.push({ filter, from });
      }
      return [];
    });
    level = inside.flat();
  }
  await inParallel(rest, AT_ONCE, async ({ filter, from }) =>
    save(await search(host, filter, from)),
  );
  return [...byCode.values()];
}

// Un solo código, para alguien que está esperando: sin reintentos
export async function fetchOneCode(
  host: string,
  code: string,
  timeout: number,
): Promise<OnlineOffer[]> {
  // Cada tienda guarda los códigos cortos con más o menos ceros adelante
  const filter = [...new Set([code.padStart(8, '0'), code.padStart(13, '0')])]
    .map((text) => `fq=alternateIds_Ean:${text}`)
    .join('&');
  const text = await fetchOnce(searchUrl(host, filter, 0), timeout);
  return (JSON.parse(text ?? '[]') as VtexProduct[])
    .flatMap(readVtexProduct)
    .filter((offer) => offer.barcode === code);
}

const searchUrl = (host: string, filter: string, from: number) =>
  `https://${host}/api/catalog_system/pub/products/search` +
  `?${filter}&_from=${from}&_to=${from + PAGE - 1}`;

async function search(
  host: string,
  filter: string,
  from: number,
): Promise<VtexProduct[]> {
  const text = await fetchText(searchUrl(host, filter, from));
  return JSON.parse(text ?? '[]') as VtexProduct[];
}

// La primera página, y cuántos productos hay en total: "resources: 0-49/1375"
async function searchWithTotal(
  host: string,
  filter: string,
): Promise<{ products: VtexProduct[]; total: number }> {
  const page = await retry(() => fetchPage(searchUrl(host, filter, 0)));
  const products = JSON.parse(page?.text ?? '[]') as VtexProduct[];
  const total = Number(page?.headers.get('resources')?.split('/')[1]);
  return { products, total: total || products.length };
}

export function readVtexProduct(product: VtexProduct): OnlineOffer[] {
  // "/Almacén/Arroz/" → ['Almacén', 'Arroz']
  const path = (product.categories[0] ?? '')
    .split('/')
    .map(cleanText)
    .filter(Boolean);
  if (path.length === 0) return [];

  return product.items.flatMap((item) => {
    const price = readPrice(item.sellers.map((one) => one.commertialOffer));
    if (!price) return [];
    const code = normalizeCode(item.ean ?? '');
    return [
      {
        ...price,
        barcode: code && isUniversalCode(code) ? code : null,
        storeCode: item.itemId,
        name: cleanText(
          product.items.length > 1
            ? (item.nameComplete ?? product.productName)
            : product.productName,
        ),
        brand: product.brand ?? '',
        modelField: product.Modelo?.[0] ?? null,
        path,
        imageUrl: item.images?.[0]?.imageUrl ?? null,
        url: product.link,
      },
    ];
  });
}
