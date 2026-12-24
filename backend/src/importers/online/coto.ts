// src/importers/online/coto.ts
import { fetchOnce, retry } from '../shared/http';
import { isUniversalCode, normalizeCode } from '../shared/product-code';
import { cleanText, toCents } from '../shared/text';
import { isRealPrice, type OnlineOffer } from './offer';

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
  // Su cartelito: "comunidad.png" es solo para los socios
  imagenDescuento?: string;
  precioDesc?: string;
}

export async function fetchCoto(): Promise<OnlineOffer[]> {
  const offers: OnlineOffer[] = [];
  for (let from = 0, total = 1; from < total; from += PAGE) {
    const page = await retry(() => fetchPage(from));
    total = page.totalNumRecs;
    offers.push(...page.records.flatMap(readCotoRecord));
  }
  return offers;
}

// A veces contesta bien pero sin la lista de productos: se vuelve a pedir
async function fetchPage(from: number): Promise<ProductList> {
  const text = await fetchOnce(
    `${SITE}/categoria?format=json&No=${from}&Nrpp=${PAGE}`,
  );
  const page = findProductList(JSON.parse(text ?? 'null'));
  if (!page) {
    const start = text?.slice(0, 200) ?? 'página inexistente';
    throw new Error(`Coto no mandó los productos desde el ${from}: ${start}`);
  }
  return page;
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
  // Los departamentos vienen en mayúsculas: "BEBIDAS SIN ALCOHOL"
  const department = get('product.LDEPAR').toLowerCase();
  const section = department.charAt(0).toUpperCase() + department.slice(1);
  const id = get('record.id');
  return [
    {
      listCents,
      ...readDiscounts(get('product.dtoDescuentos'), listCents),
      barcode: code && isUniversalCode(code) ? code : null,
      storeCode: id.split('-')[0].replace(/^0+/, ''),
      name,
      brand: get('product.MARCA') || get('product.brand'),
      modelField: null,
      path: [section, category].filter(Boolean),
      imageUrl: get('product.largeImage.url') || null,
      url: `${SITE}/productos/_/R-${id}`,
    },
  ];
}

// "30%" con el cartelito de la comunidad → "Comunidad Coto: 30% de descuento"
function readText({ textoDescuento, imagenDescuento }: CotoDiscount): string {
  const text = cleanText(textoDescuento ?? '');
  if (!text || !/comunidad/i.test(imagenDescuento ?? '')) return text;
  return `Comunidad Coto: ${text.replace(/^(\+?\d+ ?%)$/, '$1 de descuento')}`;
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
    .map((discount) => ({
      text: readText(discount),
      cents: toCents(discount.precioDesc),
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
