// src/importers/online/vtex.ts
import { fetchText, inParallel } from '../shared/http';
import { isUniversalCode, normalizeCode } from '../shared/product-code';
import { cleanText } from '../shared/text';
import { type CategoryNode, findDurableBranches } from './durables';
import { isRealPrice, type OnlineOffer } from './offer';

// VTEX es la plataforma que usan casi todas las tiendas online argentinas:
// el mismo catálogo público para todas, cambia solo la dirección.

interface VtexOffer {
  Price: number;
  ListPrice: number;
  AvailableQuantity: number;
}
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

async function search(
  host: string,
  filter: string,
  from: number,
): Promise<VtexProduct[]> {
  const text = await fetchText(
    `https://${host}/api/catalog_system/pub/products/search` +
      `?${filter}&_from=${from}&_to=${from + PAGE - 1}`,
  );
  return JSON.parse(text ?? '[]') as VtexProduct[];
}

export function readVtexProduct(product: VtexProduct): OnlineOffer[] {
  // "/Almacén/Arroz/" → ['Almacén', 'Arroz']
  const path = (product.categories[0] ?? '')
    .split('/')
    .map(cleanText)
    .filter(Boolean);
  if (path.length === 0) return [];

  return product.items.flatMap((item) => {
    const price = cheapestOffer(item.sellers);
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

function cheapestOffer(
  sellers: VtexProduct['items'][number]['sellers'],
): Pick<
  OnlineOffer,
  'listCents' | 'promo1Cents' | 'promo1Text' | 'promo2Cents' | 'promo2Text'
> | null {
  const [best] = sellers
    .map((seller) => seller.commertialOffer)
    .filter(
      (offer) =>
        offer.AvailableQuantity > 0 && isRealPrice(toCents(offer.Price)),
    )
    .sort((a, b) => a.Price - b.Price);
  if (!best) return null;

  const price = toCents(best.Price);
  const before = toCents(best.ListPrice);
  // Algunas tiendas informan cualquier cosa como precio anterior
  const isDiscount = before > price && before <= price * 3;
  return {
    listCents: isDiscount ? before : price,
    promo1Cents: isDiscount ? price : null,
    promo1Text: isDiscount ? 'Oferta online' : null,
    promo2Cents: null,
    promo2Text: null,
  };
}

function toCents(pesos: number): number {
  return Math.round(pesos * 100);
}
