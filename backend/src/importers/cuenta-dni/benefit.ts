// src/importers/cuenta-dni/benefit.ts
import type { Promo } from '../shared/promos';
import { cleanText, htmlToText } from '../shared/text';

export const CUENTA_DNI = 'Cuenta DNI';
export const BENEFITS_PAGE =
  'https://www.bancoprovincia.com.ar/cuentadni/contenidos/cdniBeneficios/';

// Un beneficio como lo entrega la página del Banco Provincia
export interface RawBenefit {
  Beneficio: {
    id: number;
    subtitulo: string | null;
    porcentaje: number;
    bajada: string | null;
    legal: string | null;
    fecha_desde: string;
    fecha_hasta: string;
    url: string;
    titulo_fecha: string;
  };
  Condiciones: { texto: string }[];
}

const DAYS = 'lunes martes miércoles jueves viernes sábado domingo'.split(' ');
const ARGENTINA_OFFSET = 3 * 60 * 60 * 1000;

// Null si el beneficio vale solo en algunas sucursales: guardarlo para toda
// la cadena sería prometer un descuento que no existe
export function readBenefit(raw: RawBenefit): Promo | null {
  const benefit = raw.Beneficio;
  const conditions = raw.Condiciones.map(({ texto }) => htmlToText(texto));
  const summary = [
    htmlToText(benefit.subtitulo ?? ''),
    htmlToText(benefit.bajada ?? ''),
  ].filter(Boolean);
  const short = [...summary, ...conditions].join('\n');
  if (/exclusiv[oa]s?( en)? (la )?sucursal/i.test(short)) return null;

  const days = cleanText(benefit.titulo_fecha).toLowerCase();
  const capCents = findPesos(short, /tope de reintegro[^$\n]*\$ ?([\d.]+)/i);
  return {
    id: String(benefit.id),
    url: BENEFITS_PAGE,
    finished: false,
    // "supermercados_martesymiercoles" → "supermercados"
    merchant: benefit.url.split('_')[0],
    title: `${CUENTA_DNI}: ${benefit.porcentaje}% de ahorro (${days})`,
    percentOff: benefit.porcentaje,
    installments: null,
    capCents,
    capPeriod: capCents ? findCapPeriod(short) : null,
    minCents: findPesos(
      short,
      /(?:m[ií]nimo de compra|iguales o superiores)[^$\n]*\$ ?([\d.]+)/i,
    ),
    weekdays: readDays(days),
    channel: 'store',
    validFrom: toDate(readTime(benefit.fecha_desde)),
    // La fecha final es el primer día en que ya no vale
    validTo: toDate(readTime(benefit.fecha_hasta) - 1),
    issuers: [CUENTA_DNI],
    cards: findCards(benefit.porcentaje, short),
    terms: [short, htmlToText(benefit.legal ?? '')].join('\n\n').trim() || null,
  };
}

// "lunes a viernes", "viernes y sábado", "todos los días"
function readDays(text: string): number[] {
  const found = DAYS.flatMap((day, i) => (text.includes(day) ? [i + 1] : []));
  if (found.length === 0) return [1, 2, 3, 4, 5, 6, 7];
  if (!/ a /.test(text)) return found;
  const [first, last] = [found[0], found[found.length - 1]];
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

// El tope "por miércoles" se renueva cada semana
function findCapPeriod(text: string): string {
  const [, period] = /tope de reintegro[^\n]*? por (\S+)/i.exec(text) ?? [];
  if (/^mes/i.test(period)) return 'month';
  if (/^(semana|lunes|martes|mi|jueves|viernes|s[aá]b|dom)/i.test(period)) {
    return 'week';
  }
  return /^d[ií]a/i.test(period) ? 'day' : 'purchase';
}

// Con dinero en cuenta, con la tarjeta Visa cargada en el celular, o con las
// dos. Si con dinero en cuenta el descuento es otro, no cuenta.
function findCards(percent: number, text: string): Promo['cards'] {
  const cards: Promo['cards'] = [];
  const lines = text.split('\n');
  const phone = lines.find((line) => /NFC.*visa/i.test(line)) ?? '';
  if (/cr[eé]dito/i.test(phone))
    cards.push({ network: 'Visa', kind: 'credit' });
  if (/d[eé]bito/i.test(phone)) cards.push({ network: 'Visa', kind: 'debit' });
  const account = lines.find((line) => /dinero en cuenta/i.test(line));
  const [, other] = /(\d+) ?%/.exec(account ?? '') ?? [];
  const sameDiscount = account && (!other || Number(other) === percent);
  if (sameDiscount || cards.length === 0) {
    cards.push({ network: null, kind: 'wallet' });
  }
  return cards;
}

function findPesos(text: string, pattern: RegExp): number | null {
  const amount = Number(pattern.exec(text)?.[1].replace(/\./g, ''));
  return amount > 0 ? amount * 100 : null;
}

// "/Date(1796094000000)/"
function readTime(raw: string): number {
  return Number(/-?\d+/.exec(raw)?.[0]);
}

function toDate(time: number): string {
  return new Date(time - ARGENTINA_OFFSET).toISOString().slice(0, 10);
}
