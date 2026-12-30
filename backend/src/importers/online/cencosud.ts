// src/importers/online/cencosud.ts
import { inParallel, postJson } from '../shared/http';
import type { PriceTag } from '../shared/price-diff';
import { isRealPrice, type OnlineOffer } from './offer';
import { readCondition, toCents } from './vtex-price';

// Jumbo, Disco y Vea dejan vacías las promos que le mandan al SEPA y no las
// ponen en el catálogo de VTEX. Sus páginas se las piden aparte a esta
// dirección, y las muestran a cualquiera que entre.
const PATH = '/_v/search-promotions';
// Productos por pedido
const BATCH = 300;
const AT_ONCE = 2;

// Las tres comparten los códigos de lo que se pesa: carne, fiambre, verdura
export const CENCOSUD = ['Jumbo', 'Disco', 'Vea'];

export const JUMBO_PRIME = 'Socios de Jumbo Prime';

export interface CencosudPromo {
  // "3x2", "2do al 70%", "25%", "Oferta", "Llevando 2"
  code: string;
  // nxm, segundo_al, percentual, fixed_price, llevando_2...
  categoryType: string;
  // El precio de cada uno, en pesos, cuando la promo es un precio
  value: number;
  start: string;
  end: string;
  // Los días en los que vale. Vacío: todos.
  days: Record<string, unknown>;
}
type PromosBySku = Record<string, CencosudPromo>;
interface Answer {
  promotions?: {
    generic?: { promotions?: PromosBySku };
    jumbo_prime?: { promotions?: PromosBySku };
  };
}

// La etiqueta de la balanza es 25 + número + ceros + control. Al SEPA mandan el
// mismo número con su propio control: 2528058000004 es el 280587.
export function readScaleCode(barcode: string): string | undefined {
  const number = /^25(\d{5})0{5}\d$/.exec(barcode)?.[1];
  if (!number) return undefined;
  const sum = [...number].reduce(
    (total, digit, i) => total + Number(digit) * (i % 2 === 0 ? 3 : 1),
    0,
  );
  return `${number}${(10 - (sum % 10)) % 10}`;
}

// Les agrega a los productos las promos que muestra la página de la tienda.
// branch: la sucursal que usa la página para quien todavía no eligió una.
export async function addPromos(
  host: string,
  branch: string,
  offers: OnlineOffer[],
  now = new Date(),
): Promise<OnlineOffer[]> {
  const batches: OnlineOffer[][] = [];
  for (let start = 0; start < offers.length; start += BATCH) {
    batches.push(offers.slice(start, start + BATCH));
  }
  const pages = await inParallel(batches, AT_ONCE, async (batch) => {
    const answer = await postJson<Answer>(`https://${host}${PATH}`, {
      seller: branch,
      skus: batch.map((offer) => offer.storeCode),
    });
    const everyone = answer?.promotions?.generic?.promotions ?? {};
    const members = answer?.promotions?.jumbo_prime?.promotions ?? {};
    return batch.map((offer) => ({
      ...offer,
      ...applyPromos(
        offer.listCents,
        everyone[offer.storeCode],
        members[offer.storeCode],
        now,
      ),
    }));
  });
  return pages.flat();
}

interface Reduced {
  cents: number;
  text: string;
  // Vale para cualquiera que lleve uno solo
  isDirect: boolean;
}

// La promo de todos y la de los socios, en los dos lugares que tiene un precio
export function applyPromos(
  listCents: number,
  everyone: CencosudPromo | undefined,
  members: CencosudPromo | undefined,
  now = new Date(),
): Omit<PriceTag, 'url'> {
  const open = readPromo(everyone, listCents, now);
  const prime = readPromo(members, listCents, now);
  const direct = open?.isDirect ? open : null;
  const conditions = [
    open && !open.isDirect ? open : null,
    prime && { ...prime, text: `${JUMBO_PRIME}: ${prime.text}` },
  ].filter((promo) => promo !== null);
  // Si hay dos con condición queda la mejor. Si empatan, la de todos.
  const [best] = conditions
    .filter((promo) => !direct || promo.cents < direct.cents)
    .sort((a, b) => a.cents - b.cents);
  return {
    listCents,
    promo1Cents: direct?.cents ?? null,
    promo1Text: direct?.text ?? null,
    promo2Cents: best?.cents ?? null,
    promo2Text: best?.text ?? null,
  };
}

// Null si ya venció, si es solo para algunos días o si no se entiende
export function readPromo(
  promo: CencosudPromo | undefined,
  listCents: number,
  now: Date,
): Reduced | null {
  if (!promo || Object.keys(promo.days ?? {}).length > 0) return null;
  if (new Date(promo.start) > now || new Date(promo.end) < now) return null;
  const found = findReduction(promo, listCents);
  return found && found.cents < listCents && isRealPrice(found.cents)
    ? found
    : null;
}

function findReduction(
  { code, categoryType, value }: CencosudPromo,
  listCents: number,
): Reduced | null {
  if (categoryType === 'percentual') {
    const percent = Number(/^(\d{1,2}) ?%$/.exec(code.trim())?.[1]);
    return percent
      ? {
          cents: Math.round(listCents * (1 - percent / 100)),
          text: `${percent}% de descuento`,
          isDirect: true,
        }
      : null;
  }
  if (categoryType === 'fixed_price') {
    return { cents: toCents(value), text: 'Oferta online', isDirect: true };
  }
  const count = /^llevando_(\d{1,2})$/.exec(categoryType)?.[1];
  if (count) {
    return {
      cents: toCents(value),
      text: `Llevando ${count} unidades`,
      isDirect: false,
    };
  }
  const condition = readCondition(code, listCents);
  return condition && { ...condition, isDirect: false };
}
