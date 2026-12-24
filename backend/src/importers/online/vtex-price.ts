// src/importers/online/vtex-price.ts
import type { PriceTag } from '../shared/price-diff';
import { isRealPrice } from './offer';

// Las promos que VTEX le pone a un producto. El nombre viene en uno de los dos
// campos, según la versión de la tienda.
interface VtexPromo {
  Name?: string;
  '<Name>k__BackingField'?: string;
}
export interface VtexOffer {
  Price: number;
  ListPrice: number;
  AvailableQuantity: number;
  // Las que piden llevar más de uno: "2do al 70%"
  Teasers?: VtexPromo[];
  // Las que ya están descontadas en el precio: "20% Off Mi Crf"
  DiscountHighLight?: VtexPromo[];
}

const MI_CARREFOUR = 'Socios de Mi Carrefour';
const IS_MI_CARREFOUR = /\bmi (crf|carrefour)\b/i;

// El mejor precio de los vendedores que tienen stock. Null si no hay ninguno.
export function readPrice(offers: VtexOffer[]): PriceTag | null {
  const [best] = offers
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
  const names = (promos: VtexPromo[] = []) =>
    promos.map((promo) => promo['<Name>k__BackingField'] ?? promo.Name ?? '');

  // Carrefour publica como precio el de los socios: para los demás vale el
  // de lista
  const isForMembers = names(best.DiscountHighLight).some((name) =>
    IS_MI_CARREFOUR.test(name),
  );
  if (isDiscount && isForMembers) {
    const percent = Math.round(100 - (100 * price) / before);
    return {
      listCents: before,
      promo1Cents: null,
      promo1Text: null,
      promo2Cents: price,
      promo2Text: `${MI_CARREFOUR}: ${percent}% de descuento`,
    };
  }

  const [condition] = names(best.Teasers)
    .map((name) => readCondition(name, price))
    .filter((found) => found !== null)
    .sort((a, b) => a.cents - b.cents);
  return {
    listCents: isDiscount ? before : price,
    promo1Cents: isDiscount ? price : null,
    promo1Text: isDiscount ? 'Oferta online' : null,
    promo2Cents: condition?.cents ?? null,
    promo2Text: condition?.text ?? null,
  };
}

// "PROMO-2do al 70% Max 24 unidades Combinable SEDAL-Reg-2-70" → a cuánto
// queda cada uno cumpliendo la condición, y el texto para mostrar.
// Null si no se entiende: mejor no prometer nada.
export function readCondition(
  name: string,
  price: number,
): { cents: number; text: string } | null {
  const found = findCondition(name, price);
  if (!found || found.cents >= price || !isRealPrice(found.cents)) return null;
  return IS_MI_CARREFOUR.test(name)
    ? { ...found, text: `${MI_CARREFOUR}: ${found.text}` }
    : found;
}

function findCondition(
  name: string,
  price: number,
): { cents: number; text: string } | null {
  // "2x$1750" y "Llevando 3 a $2.160/u": el total, o cada uno
  const total = /\b(\d{1,2}) ?x ?\$ ?([\d.]+)/i.exec(name);
  if (total) {
    const count = Number(total[1]);
    return {
      cents: Math.round(readPesos(total[2]) / count),
      text: `Llevando ${count} unidades`,
    };
  }
  const each = /llevando (\d{1,2}) a \$ ?([\d.]+) ?(?:c?\/ ?u)/i.exec(name);
  if (each) {
    return {
      cents: readPesos(each[2]),
      text: `Llevando ${each[1]} unidades`,
    };
  }
  // "3x2" y "Lleva 3 paga 2"
  const swap =
    /\b(\d{1,2}) ?x ?(\d{1,2})\b/i.exec(name) ??
    /llev[aá]s? (\d{1,2}),? (?:y )?pag[aá]s? (\d{1,2})/i.exec(name);
  if (swap) {
    const [take, pay] = [Number(swap[1]), Number(swap[2])];
    if (pay < 1 || take <= pay || take > 12) return null;
    return { cents: Math.round((price * pay) / take), text: `${take}x${pay}` };
  }
  // "2do al 70%" descuenta el 70% del segundo: cada uno sale 35% menos
  const second =
    /\b2 ?(?:do|da|°|º)\.?(?: unidad)? al? ?(\d{2,3}) ?%/i.exec(name) ??
    /\b(\d{2}) ?% (?:off |de descuento )?en (?:la|el) (?:2 ?(?:da|do)|segund[ao])/i.exec(
      name,
    );
  if (second) {
    const percent = Number(second[1]);
    if (percent > 100) return null;
    return {
      cents: Math.round(price * (1 - percent / 200)),
      text: `2do al ${percent}%`,
    };
  }
  return null;
}

// "1.750" → 175000 centavos
function readPesos(text: string): number {
  return Number(text.replace(/\./g, '')) * 100;
}

export function toCents(pesos: number): number {
  return Math.round(pesos * 100);
}
