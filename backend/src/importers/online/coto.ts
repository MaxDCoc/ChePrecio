// src/importers/online/coto.ts
import { fetchText } from '../shared/http';
import { isUniversalCode, normalizeCode } from '../shared/product-code';
import { cleanText, toCents } from '../shared/text';
import { findDurableCategory, findModel, sectionKind } from './durables';
import { canBeIdentified, isRealPrice, type OnlineOffer } from './offer';

// Coto no informa sus precios al SEPA: salen de su tienda online,
// que entrega el catálogo completo en páginas.

const SITE = 'https://www.coto.com.ar/sitios/cdigi';
const PAGE = 500;

type Attributes = Record<string, string[] | undefined>;
export interface CotoRecord {
  attributes?: Attributes | null;
  records?: CotoRecord[] | null;
}
interface CotoDiscount {
  textoDescuento?: string;
  precioDesc?: string;
}

export async function fetchCoto(): Promise<OnlineOffer[]> {
  const offers: OnlineOffer[] = [];
  for (let from = 0, total = 1; from < total; from += PAGE) {
    const text = await fetchText(
      `${SITE}/categoria?format=json&No=${from}&Nrpp=${PAGE}`,
    );
    const page = findProductList(JSON.parse(text ?? 'null'));
    if (!page) throw new Error('Coto cambió el formato de su catálogo');
    total = page.totalNumRecs;
    offers.push(
      ...page.records.flatMap(readCotoRecord).filter(canBeIdentified),
    );
  }
  return offers;
}

interface ProductList {
  totalNumRecs: number;
  records: CotoRecord[];
}

// La lista de productos está en algún lugar de la página
function findProductList(node: unknown): ProductList | null {
  if (typeof node !== 'object' || node === null) return null;
  const list = node as Partial<ProductList>;
  if (typeof list.totalNumRecs === 'number' && Array.isArray(list.records)) {
    return list as ProductList;
  }
  for (const child of Object.values(node)) {
    const found = findProductList(child);
    if (found) return found;
  }
  return null;
}

export function readCotoRecord(record: CotoRecord): OnlineOffer[] {
  const attributes: Attributes = {
    ...record.records?.[0]?.attributes,
    ...record.attributes,
  };
  const get = (name: string) => cleanText(attributes[name]?.[0] ?? '');

  const listCents = toCents(
    get('sku.activePrice').replace(/(\.\d\d)\d+$/, '$1'),
  );
  const name = get('product.displayName');
  const category = get('product.category');
  // Lo que se vende por peso tiene un código propio de cada local
  if (!isRealPrice(listCents) || !name || !category) return [];

  const code = normalizeCode(get('product.eanPrincipal'));
  const section = get('product.LDEPAR');
  const durable = findDurableCategory([section, category]);
  const id = get('record.id');
  return [
    {
      listCents,
      ...readDiscounts(get('product.dtoDescuentos'), listCents),
      barcode: code && isUniversalCode(code) ? code : null,
      storeCode: id.split('-')[0].replace(/^0+/, ''),
      name,
      brand: get('product.MARCA') || get('product.brand'),
      model: durable ? findModel(name) : null,
      category: durable ?? category,
      kind: durable ? 'durable' : sectionKind(section),
      isOwnCategory: durable !== null,
      imageUrl: get('product.largeImage.url') || null,
      url: `${SITE}/productos/_/R-${id}`,
    },
  ];
}

// "25%Dto" vale para cualquiera que compre uno. Lo demás ("2x1", "1 Pago 20%")
// tiene una condición, así que va aparte y con su texto.
function readDiscounts(
  json: string,
  listCents: number,
): Pick<
  OnlineOffer,
  'promo1Cents' | 'promo1Text' | 'promo2Cents' | 'promo2Text'
> {
  const discounts = (JSON.parse(json || '[]') as CotoDiscount[])
    .map(({ textoDescuento, precioDesc }) => ({
      text: cleanText(textoDescuento ?? ''),
      cents: toCents(precioDesc),
    }))
    .filter(
      (discount): discount is { text: string; cents: number } =>
        discount.text !== '' &&
        isRealPrice(discount.cents) &&
        discount.cents < listCents,
    )
    .sort((a, b) => a.cents - b.cents);
  const isPlain = (text: string) => /^\d+\s*% ?dto\.?$/i.test(text);
  const plain = discounts.find((discount) => isPlain(discount.text));
  const conditional = discounts.find((discount) => !isPlain(discount.text));
  return {
    promo1Cents: plain?.cents ?? null,
    promo1Text: plain?.text ?? null,
    promo2Cents: conditional?.cents ?? null,
    promo2Text: conditional?.text ?? null,
  };
}
