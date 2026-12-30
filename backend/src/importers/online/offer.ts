// src/importers/online/offer.ts
import type { PriceTag } from '../shared/price-diff';

// Un producto a la venta en una tienda online, tal como lo informa la tienda
export interface OnlineOffer extends PriceTag {
  // Código de barras universal. Null si la tienda no lo informa.
  barcode: string | null;
  // Código propio de la tienda
  storeCode: string;
  // El precio es el del kilo, aunque el paquete traiga más
  isPerKilo?: boolean;
  // Lo que se pesa en Jumbo, Disco y Vea: el número que le ponen las tres,
  // también en el SEPA
  scaleCode?: string;
  name: string;
  brand: string;
  // Lo que dice la ficha técnica, si tiene
  modelField: string | null;
  // De lo general a lo particular: ['Lavado', 'Lavarropas']
  path: string[];
  imageUrl: string | null;
  url: string;
}

// Precios de relleno: nadie vende algo a $1 ni a $99.999.999
const MIN_CENTS = 1_000;
const MAX_CENTS = 9_999_999_900;

export function isRealPrice(cents: number | null): cents is number {
  return cents !== null && cents >= MIN_CENTS && cents < MAX_CENTS;
}
