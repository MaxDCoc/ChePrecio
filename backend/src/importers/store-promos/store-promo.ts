// src/importers/store-promos/store-promo.ts
import type { CardKind, Promo } from '../shared/promos';
import { cleanText } from '../shared/text';
import { findIssuer, MAS_CLUB } from './issuers';

// Las promos que publican Carrefour y Changomás en sus páginas: las de los
// bancos y las de los socios de sus clubes. Las dos usan el mismo formato.
export interface RawStorePromo {
  id: string;
  title: string | null;
  sub_title: string | null;
  discount_percentage: string | number | null;
  discounts_amount_installments: string | number | null;
  img_card: string | null;
  img_card_2?: string | null;
  active: string | boolean;
  active_from: string | null;
  active_to: string | null;
  // En qué fechas vale, para leer: "Miércoles 9, 16 y 23 de diciembre"
  validText: string | null;
  legal: string | null;
  isMasClub?: boolean | null;
  [field: string]: unknown;
}

export interface PromoStore {
  name: string;
  url: string;
  // A qué cadenas se aplica y si es en el local, online o en los dos
  readPlace: (
    promo: RawStorePromo,
  ) => { merchant: string; channel: Promo['channel'] } | null;
  // Changomás titula "Presencial y online": hay que decir de quién es
  titleHasIssuer: boolean;
}

const DAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

// No sirven para cualquiera: son de otras tiendas, de unas pocas provincias o
// por única vez
const NOT_FOR_EVERYONE =
  /\bmasgo\b|en las provincias de|primera compra|programando la entrega/i;

const ANY_PAYMENT = /todos los medios de pago/i;

// Una promo puede dar varias: una por cada fecha suelta. Vacío si ya no vale,
// si no es para cualquiera o si no se sabe con qué se paga.
export function readStorePromo(
  raw: RawStorePromo,
  store: PromoStore,
  today: string,
): Promo[] {
  const title = textOf(raw.title);
  const details = textOf(raw.sub_title);
  const dates = textOf(raw.validText);
  const short = [title, details, dates].join('\n');
  if (!isTrue(raw.active) || NOT_FOR_EVERYONE.test(short)) return [];

  const percentOff = numberOf(raw.discount_percentage);
  const installments = numberOf(raw.discounts_amount_installments);
  if (percentOff === null && installments === null) return [];

  const issuer = raw.isMasClub
    ? MAS_CLUB
    : findIssuer([
        title,
        ...[raw.img_card, raw.img_card_2].map(textOf),
        details,
      ]);
  const place = store.readPlace(raw);
  if (!issuer || !place) return [];
  // Un descuento para todos no es del banco que está en el dibujo
  if (issuer.kind !== 'club' && ANY_PAYMENT.test(title)) return [];

  const from = toDate(raw.active_from) ?? today;
  // La fecha final es el primer día en que ya no vale
  const to = dayBefore(toDate(raw.active_to) ?? '9999-12-31');
  const weekdays = DAYS.flatMap((day, i) => (isTrue(raw[day]) ? [i + 1] : []));
  const terms = [details, textOf(raw.legal)].filter(Boolean).join('\n\n');
  const benefit = percentOff
    ? `${percentOff}% de descuento`
    : `${installments} cuotas sin interés`;
  // El legal de una promo sin tope puede nombrar el tope de otra
  const cap = /sin tope/i.test(title) ? null : findCap(terms);
  const promo: Omit<Promo, 'id' | 'validFrom' | 'validTo'> = {
    url: store.url,
    finished: false,
    ...place,
    title: store.titleHasIssuer
      ? title.replace(/[.\s]+$/, '')
      : `${issuer.name}: ${benefit}. ${title}`,
    percentOff,
    installments,
    capCents: cap?.cents ?? null,
    capPeriod: cap?.period ?? null,
    minCents: findMinimum(details),
    weekdays: weekdays.length > 0 ? weekdays : [1, 2, 3, 4, 5, 6, 7],
    issuers: [issuer.name],
    cards: findCards(issuer.kind, short),
    terms: terms || null,
  };

  const days = readDates(dates, from, to);
  if (!days) {
    if (to < today) return [];
    return [{ ...promo, id: raw.id, validFrom: from, validTo: to }];
  }
  return days
    .filter((range) => range.to >= today)
    .map((range) => ({
      ...promo,
      id: `${raw.id}/${range.from}`,
      validFrom: range.from,
      validTo: range.to,
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    }));
}

const MONTHS =
  'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(
    ' ',
  );

// "Sábado 19 y 26 de diciembre" → esos dos días. "Del 21 al 31 de diciembre" →
// un período. Null si no nombra fechas: vale todos los días que dice.
function readDates(
  text: string,
  from: string,
  to: string,
): { from: string; to: string }[] | null {
  const found = new RegExp(
    `(\\d{1,2}(?:[\\s,yal]*(?:[a-záéíóú]+ )?\\d{1,2})*) (?:de )?(${MONTHS.join('|')})`,
    'i',
  ).exec(text);
  if (!found) return null;
  const days = [...found[1].matchAll(/\d{1,2}/g)].map(([day]) => Number(day));
  const month = MONTHS.indexOf(found[2].toLowerCase()) + 1;
  // El año es el que cae adentro de la vigencia
  const years = [Number(to.slice(0, 4)), Number(from.slice(0, 4))];
  const toText = (day: number) => {
    const dates = years.map((year) => [year, pad(month), pad(day)].join('-'));
    return dates.find((date) => date >= from && date <= to) ?? dates[0];
  };
  const isPeriod = days.length === 2 && /\bal\b/i.test(found[1]);
  return isPeriod
    ? [{ from: toText(days[0]), to: toText(days[1]) }]
    : days.map((day) => ({ from: toText(day), to: toText(day) }));
}

const pad = (value: number) => String(value).padStart(2, '0');

const PERIODS: [RegExp, string][] = [
  [/seman/i, 'week'],
  [/mes|mensual/i, 'month'],
  [/d[ií]a|diari/i, 'day'],
  [/transac|compra/i, 'purchase'],
];

function findCap(text: string): { cents: number; period: string } | null {
  const found = /tope[^$\n]{0,60}\$ ?([\d.]+)([^\n.]{0,40})/i.exec(text);
  const cents = found && readPesos(found[1]);
  if (!found || !cents) return null;
  const period = PERIODS.find(([pattern]) => pattern.test(found[2]))?.[1];
  return { cents, period: period ?? 'purchase' };
}

function findMinimum(text: string): number | null {
  const found =
    /(?:m[ií]n[ií]?mo de compra|compras? (?:superiores|a partir|desde))[^$\n]{0,20}\$ ?([\d.]+)/i.exec(
      text,
    );
  return found && readPesos(found[1]);
}

function readPesos(text: string): number | null {
  const pesos = Number(text.replace(/\./g, ''));
  return pesos > 0 ? pesos * 100 : null;
}

// Un banco vale con sus tarjetas; un club, con ser socio
function findCards(kind: CardKind, text: string): Promo['cards'] {
  if (kind !== 'credit') return [{ network: null, kind }];
  const kinds: CardKind[] = [];
  if (/cr[eé]dito/i.test(text)) kinds.push('credit');
  if (/d[eé]bito/i.test(text)) kinds.push('debit');
  if (kinds.length === 0) kinds.push('credit');
  const networks = ['Visa', 'Mastercard', 'Cabal'].filter((network) =>
    new RegExp(network, 'i').test(text),
  );
  return kinds.flatMap((card) =>
    (networks.length > 0 ? networks : [null]).map((network: string | null) => ({
      network,
      kind: card,
    })),
  );
}

// Carrefour escribe "null" y "true" como texto
function textOf(value: unknown): string {
  return typeof value === 'string' && value !== 'null'
    ? value.split('\n').map(cleanText).filter(Boolean).join('\n')
    : '';
}

function numberOf(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

function isTrue(value: unknown): boolean {
  return value === true || value === 'true';
}

function toDate(value: string | null): string | null {
  return /^\d{4}-\d\d-\d\d/.exec(value ?? '')?.[0] ?? null;
}

function dayBefore(date: string): string {
  if (date.startsWith('9999')) return date;
  const time = Date.parse(`${date}T00:00:00Z`) - 24 * 60 * 60 * 1000;
  return new Date(time).toISOString().slice(0, 10);
}
