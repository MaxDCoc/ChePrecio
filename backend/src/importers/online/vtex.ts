// src/importers/online/vtex.ts
import { fetchText } from '../shared/http';
import { isUniversalCode, normalizeCode } from '../shared/product-code';
import { cleanText } from '../shared/text';
import {
  type CategoryNode,
  findDurableBranches,
  findDurableCategory,
  findModel,
  sectionKind,
} from './durables';
import { canBeIdentified, isRealPrice, type OnlineOffer } from './offer';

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
// VTEX no deja pasar de acá en una misma búsqueda
const MAX_RESULTS = 2500;

export async function fetchByCodes(
  host: string,
  codes: string[],
): Promise<OnlineOffer[]> {
  const offers: OnlineOffer[] = [];
  for (let start = 0; start < codes.length; start += PAGE) {
    const wanted = codes.slice(start, start + PAGE);
    // Las tiendas guardan el código con sus ceros adelante: 13 cifras
    const filters = wanted.map(
      (code) => `fq=alternateIds_Ean:${code.padStart(8, '0')}`,
    );
    const products = await search(host, filters.join('&'), 0);
    const asked = new Set(wanted);
    offers.push(
      ...products
        .flatMap(readVtexProduct)
        .filter((offer) => offer.barcode !== null && asked.has(offer.barcode)),
    );
  }
  return offers;
}

export async function fetchDurables(host: string): Promise<OnlineOffer[]> {
  const tree = await fetchText(
    `https://${host}/api/catalog_system/pub/category/tree/4`,
  );
  const branches = findDurableBranches(
    JSON.parse(tree ?? '[]') as CategoryNode[],
  );
  const offers: OnlineOffer[] = [];
  for (const branch of branches) {
    for (let from = 0; from < MAX_RESULTS; from += PAGE) {
      const products = await search(host, `fq=C:${branch}`, from);
      offers.push(
        ...products
          .flatMap(readVtexProduct)
          .filter((offer) => offer.isOwnCategory && canBeIdentified(offer)),
      );
      if (products.length < PAGE) break;
    }
  }
  return offers;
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
  const path = (product.categories[0] ?? '').split('/').filter(Boolean);
  if (path.length === 0) return [];
  const durable = findDurableCategory(path);

  return product.items.flatMap((item) => {
    const price = cheapestOffer(item.sellers);
    if (!price) return [];
    const code = normalizeCode(item.ean ?? '');
    const name = cleanText(
      product.items.length > 1
        ? (item.nameComplete ?? product.productName)
        : product.productName,
    );
    return [
      {
        ...price,
        barcode: code && isUniversalCode(code) ? code : null,
        storeCode: item.itemId,
        name,
        brand: product.brand ?? '',
        model: durable
          ? (findModel(product.Modelo?.[0] ?? '') ?? findModel(name))
          : null,
        category: durable ?? cleanText(path[path.length - 1]),
        kind: durable ? 'durable' : sectionKind(path[0]),
        isOwnCategory: durable !== null,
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
