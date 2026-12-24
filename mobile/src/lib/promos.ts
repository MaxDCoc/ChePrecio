import type {
  IssuerPromotions,
  Offer,
  Promotion,
  ShopBrand,
} from '@/api/types';
import { formatMoney, plural } from './format';

const PERIODS = {
  purchase: 'por compra',
  day: 'por día',
  week: 'por semana',
  month: 'por mes',
  total: 'en total',
} as const;

// "30%", "6 cuotas sin interés"
export function promoBenefit(promo: Promotion): string {
  if (promo.percentOff) return `${Math.round(promo.percentOff)}%`;
  const free = promo.interestFree ? ' sin interés' : '';
  return `${promo.installments} cuotas${free}`;
}

export function promoIssuers(promo: Promotion): string {
  const [first, second, ...rest] = promo.issuers;
  if (!first) return 'medios de pago adheridos';
  if (!second) return first;
  return rest.length > 0
    ? `${first}, ${second} y ${rest.length} más`
    : `${first} y ${second}`;
}

// "Solo jubilados", "Solo si cobrás el sueldo ahí"
export const promoAudience = (promo: Promotion): string | null =>
  promo.audience && `Solo ${promo.audience}`;

export function promoLimits(promo: Promotion): string | null {
  const limits = [
    promo.capCents &&
      `Tope de ${formatMoney(promo.capCents)}${promo.capPeriod ? ` ${PERIODS[promo.capPeriod]}` : ''}`,
    promo.minCents && `compra mínima de ${formatMoney(promo.minCents)}`,
    promo.channel === 'store' && 'solo en sucursales',
    promo.channel === 'online' && 'solo online',
  ].filter(Boolean);
  if (limits.length === 0) return null;
  const text = limits.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}

export interface MyPrice {
  cents: number;
  // Con qué se llega a ese precio: "Banco Galicia", "Mi Carrefour"
  issuer: string;
}

// Lo que termina pagando esta persona con lo que tiene: su club, su tarjeta o
// su billetera. Vacío si no le baja el precio.
export function priceForMe(
  offer: Offer,
  promos: Promotion[],
  mine: ReadonlySet<string>,
): MyPrice | null {
  let best: MyPrice | null = null;
  const consider = (cents: number, issuer: string) => {
    if (cents < (best?.cents ?? offer.cents)) best = { cents, issuer };
  };
  if (offer.club && offer.offerCents && mine.has(offer.club)) {
    consider(offer.offerCents, offer.club);
  }
  for (const promo of promos) {
    if (!promo.percentOff || !isValidFor(promo, offer)) continue;
    // No sabemos si cumple: mejor no prometerle un precio que no le van a hacer
    if (promo.audience) continue;
    // Con una compra más chica, el descuento no corre
    if (promo.minCents && promo.minCents > offer.cents) continue;
    const issuer = promo.issuers.find((name) => mine.has(name));
    if (!issuer) continue;
    const discount = Math.min(
      (offer.cents * promo.percentOff) / 100,
      promo.capCents ?? Infinity,
    );
    consider(Math.round(offer.cents - discount), issuer);
  }
  return best;
}

// De todos los precios, el que termina más bajo con lo que tiene la persona
export function bestForMe(
  offers: Offer[],
  promos: Promotion[],
  mine: ReadonlySet<string>,
): (MyPrice & { offer: Offer }) | null {
  let best: (MyPrice & { offer: Offer }) | null = null;
  for (const offer of offers) {
    const price = priceForMe(offer, promos, mine);
    if (price && (!best || price.cents < best.cents)) {
      best = { ...price, offer };
    }
  }
  // Solo si le gana al precio más bajo sin tarjeta
  return best && best.cents < offers[0].cents ? best : null;
}

const isValidFor = (promo: Promotion, offer: Offer) =>
  promo.chainIds.includes(offer.chainId) &&
  (promo.channel === 'both' || (promo.channel === 'online') === offer.isOnline);

// La mejor de hoy para ese precio, de las que son para todos. Ya vienen
// ordenadas de mayor a menor.
export const bestPromo = (promos: Promotion[], offer: Offer) =>
  promos.find((promo) => !promo.audience && isValidFor(promo, offer));

// Las que sirven en alguno de los precios que se están mostrando. La misma promo
// en varias cadenas viene repetida: acá queda una sola, con todas.
export function usefulPromos(
  promos: Promotion[],
  offers: Offer[],
): Promotion[] {
  const merged = new Map<string, Promotion>();
  for (const promo of promos) {
    if (!offers.some((offer) => isValidFor(promo, offer))) continue;
    const key = [
      promoBenefit(promo),
      promoLimits(promo),
      promo.audience,
      ...promo.issuers,
    ].join('|');
    const same = merged.get(key);
    merged.set(
      key,
      same
        ? { ...same, chainIds: [...same.chainIds, ...promo.chainIds] }
        : promo,
    );
  }
  return [...merged.values()];
}

// Cada cadena escribe sus ofertas a su manera: "25% de descuento. 2DO AL 50%
// LINEA COC - Vigencia: Desde el 21/12/2026 hasta el 27/12/2026". Se muestra
// qué hay que hacer y hasta cuándo: "2do al 50%, hasta el 27/12".
export function summarizeOffer(text: string): string {
  const dates = [
    ...text.matchAll(/(\d{1,2})\/(\d{1,2})\/\d{4}|\d{4}-(\d{2})-(\d{2})/g),
  ];
  const last = dates.at(-1);
  const until = last
    ? ` hasta el ${Number(last[1] ?? last[4])}/${Number(last[2] ?? last[3])}`
    : '';
  const deal = findDeal(text);
  if (deal) return until ? `${deal},${until}` : deal;
  return `Oferta${until}`;
}

function findDeal(text: string): string | null {
  const [combo] = text.match(/\b\d+\s?x\s?\d+\b/i) ?? [];
  if (combo) return combo.toLowerCase().replace(/\s/g, '');
  const [, second] =
    text.match(/\b2d[oa] al (\d+)\s?%/i) ??
    text.match(/(\d+)\s?%\s?(?:en la )?2d[oa]\b/i) ??
    [];
  if (second) return `Segunda unidad al ${second}%`;
  const [, units] = text.match(/llevando (\d+)/i) ?? [];
  if (units) return `Llevando ${plural(Number(units), 'unidad', 'unidades')}`;
  const [, percent] = text.match(/(\d+)\s?%/) ?? [];
  if (Number(percent) > 0) {
    const inOne = /\b1 pago\b/i.test(text) ? ' en un pago' : '';
    return `${percent}% de descuento${inOne}`;
  }
  return null;
}

// Las promos que valen en los locales de la zona. La de un súper que está a
// 400 km no sirve.
export function promosInZone(
  issuers: IssuerPromotions[],
  shops: ShopBrand[],
): IssuerPromotions[] {
  const names = new Set(shops.map((shop) => shop.name));
  return issuers.flatMap((one) => {
    const promotions = one.promotions.flatMap((promo) => {
      const here = promo.shops.filter((name) => names.has(name));
      return here.length > 0 ? [{ ...promo, shops: here }] : [];
    });
    return promotions.length > 0 ? [{ ...one, promotions }] : [];
  });
}

// Primero lo que tiene la persona; adentro de cada grupo, sigue el orden
export const sortByMine = (
  issuers: IssuerPromotions[],
  mine: ReadonlySet<string>,
) =>
  [...issuers].sort(
    (a, b) => Number(mine.has(b.issuer)) - Number(mine.has(a.issuer)),
  );
