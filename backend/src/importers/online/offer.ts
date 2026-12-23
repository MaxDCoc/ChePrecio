// src/importers/online/offer.ts
import type { PriceTag } from '../shared/price-diff';

export type CategoryKind = 'consumable' | 'durable';

// Un producto a la venta en una tienda online
export interface OnlineOffer extends PriceTag {
  // Código de barras universal. Null si la tienda no lo informa.
  barcode: string | null;
  // Código propio de la tienda
  storeCode: string;
  name: string;
  brand: string;
  model: string | null;
  category: string;
  kind: CategoryKind;
  // La categoría ya es una de las nuestras: no hay que traducirla
  isOwnCategory: boolean;
  imageUrl: string | null;
  url: string;
}

// Un aparato sin código de barras ni modelo no se puede comparar con el de
// otra tienda. Con la comida suelta (tomates, asado) alcanza el nombre.
export function canBeIdentified(offer: OnlineOffer): boolean {
  return (
    offer.barcode !== null ||
    offer.model !== null ||
    offer.kind === 'consumable'
  );
}

// Precios de relleno: nadie vende algo a $1 ni a $99.999.999
const MIN_CENTS = 1_000;
const MAX_CENTS = 9_999_999_900;

export function isRealPrice(cents: number | null): cents is number {
  return cents !== null && cents >= MIN_CENTS && cents < MAX_CENTS;
}
