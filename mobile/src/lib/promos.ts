import type { Offer, Promotion } from '@/api/types';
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

const isValidFor = (promo: Promotion, offer: Offer) =>
  promo.chainIds.includes(offer.chainId) &&
  (promo.channel === 'both' || (promo.channel === 'online') === offer.isOnline);

// La mejor de hoy para ese precio. Ya vienen ordenadas de mayor a menor.
export const bestPromo = (promos: Promotion[], offer: Offer) =>
  promos.find((promo) => isValidFor(promo, offer));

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
