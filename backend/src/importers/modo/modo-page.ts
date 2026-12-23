// src/importers/modo/modo-page.ts
import { cleanText } from '../shared/text';

type CardKind = 'credit' | 'debit' | 'wallet';

export interface ModoPromo {
  id: string;
  slug: string;
  finished: boolean;
  // Dónde se usa: "ChangoMás", "Supermercados adheridos"
  merchant: string;
  title: string;
  percentOff: number | null;
  // Máximo de cuotas sin interés
  installments: number | null;
  capCents: number | null;
  capPeriod: string | null;
  minCents: number | null;
  weekdays: number[];
  channel: 'store' | 'online' | 'both';
  validFrom: string;
  validTo: string;
  issuers: string[];
  // Tarjeta vacía = dinero en cuenta
  cards: { network: string | null; kind: CardKind }[];
  terms: string | null;
}

interface RawContent {
  title?: string;
  description?: string;
}
interface RawPromo {
  card: { content: { row: { text: string }[] } };
  sections: Record<string, { contents: RawContent[] }>;
  promotion: {
    id: string;
    slug: string;
    title: string;
    name: string;
    description: string | null;
    short_description: string | null;
    calculated_status: string;
    days_of_week: string;
    start_date: string;
    stop_date: string;
    payment_flow: string;
  };
  trigger_params: {
    credit_list?: string[];
    debit_list?: string[];
    installments?: { type: string; number: number }[];
    min_amount?: number;
    cap_transaction?: number;
    cap_amount_period?: number;
    cap_period?: string;
  };
}

const START = '"promotion":{"card"';
const WEEKDAYS = 'LMXJVSD';
const CAP_PERIODS: Record<string, string> = {
  day: 'day',
  week: 'week',
  month: 'month',
  promo: 'total',
};
const CARDS: Record<string, string> = {
  american_express: 'American Express',
  cabal: 'Cabal',
  confiable: 'Confiable',
  dinners_club: 'Diners Club',
  maestro: 'Maestro',
  master: 'Mastercard',
  naranja: 'Naranja',
  visa: 'Visa',
};

// Cualquier banco vale si se paga con la app
export const ANY_BANK = 'MODO';

// El banco no viene en un campo aparte: está en el nombre de la promo
const ISSUERS: [RegExp, string[]][] = [
  [/macro/i, ['Banco Macro']],
  [/credicoop|redbc/i, ['Banco Credicoop']],
  [/comafi/i, ['Banco Comafi']],
  [
    /\bgp\b|grupo petersen/i,
    [
      'Banco San Juan',
      'Banco Santa Fe',
      'Banco Santa Cruz',
      'Banco Entre Ríos',
    ],
  ],
  [/\bbna\b|banco naci[oó]n/i, ['Banco Nación']],
  [/galicia/i, ['Banco Galicia']],
  [/hipotecario/i, ['Banco Hipotecario']],
  [/\bicbc\b|\byoy\b/i, ['ICBC']],
  [/naranja/i, ['Naranja X']],
  [/supervielle/i, ['Banco Supervielle']],
  [/\bciudad\b|buepp/i, ['Banco Ciudad']],
  [/\bbpn\b/i, ['Banco Provincia del Neuquén']],
  [/\bbbva\b/i, ['BBVA']],
  [/santander/i, ['Banco Santander']],
  [/banco corrientes|corrientes-/i, ['Banco de Corrientes']],
  [/columbia/i, ['Banco Columbia']],
  [/patagonia/i, ['Banco Patagonia']],
];

// Lee la promo que viene dentro de la página. Null si la página ya no la trae.
export function parsePromoPage(html: string): ModoPromo | null {
  const data = readPageData(html);
  const start = data.indexOf(START);
  if (start < 0) return null;
  const raw = JSON.parse(
    cutObject(data, start + '"promotion":'.length),
  ) as RawPromo;
  const { promotion, trigger_params: rules } = raw;

  const [merchant, ...benefits] = raw.card.content.row.map((row) =>
    cleanText(row.text),
  );
  const benefit = benefits.join(' ');
  const percent = /(\d+(?:[.,]\d+)?)\s*%/.exec(benefit);
  const section = (name: string) =>
    (raw.sections[name]?.contents ?? [])
      .map((content) => htmlToText(resolveText(data, content.description)))
      .filter(Boolean)
      .join('\n');
  const howTo = section('body');

  return {
    id: promotion.id,
    slug: promotion.slug,
    finished: promotion.calculated_status.startsWith('finished'),
    merchant,
    title: `${cleanText(promotion.title) || merchant}: ${benefit}`,
    percentOff: percent ? Number(percent[1].replace(',', '.')) : null,
    installments: readInstallments(rules, benefit),
    ...readCap(rules),
    minCents: pesosToCents(rules.min_amount),
    weekdays: [...promotion.days_of_week]
      .map((day) => WEEKDAYS.indexOf(day) + 1)
      .filter((day) => day > 0),
    channel: readChannel(promotion.payment_flow),
    validFrom: promotion.start_date,
    validTo: promotion.stop_date,
    issuers: findIssuers(
      [
        promotion.slug,
        promotion.short_description,
        promotion.title,
        promotion.name,
        promotion.description,
      ].join(' '),
      howTo,
    ),
    cards: readCards(rules),
    // Algunas ponen un punto en vez de las condiciones
    terms:
      [howTo, section('tyc')].filter((text) => text.length > 1).join('\n\n') ||
      null,
  };
}

function readCap(
  rules: RawPromo['trigger_params'],
): Pick<ModoPromo, 'capCents' | 'capPeriod'> {
  const period = CAP_PERIODS[rules.cap_period ?? ''];
  const perPeriod = pesosToCents(rules.cap_amount_period);
  if (perPeriod && period) return { capCents: perPeriod, capPeriod: period };
  const perPurchase = pesosToCents(rules.cap_transaction);
  return {
    capCents: perPurchase,
    capPeriod: perPurchase ? 'purchase' : null,
  };
}

function readInstallments(
  rules: RawPromo['trigger_params'],
  benefit: string,
): number | null {
  const numbers = (rules.installments ?? [])
    .filter((option) => option.type === 'sin_interes')
    .map((option) => option.number);
  const text = /(\d+)\s*(?:cuotas|csi)/i.exec(benefit);
  if (text) numbers.push(Number(text[1]));
  const most = Math.max(0, ...numbers);
  return most > 1 ? most : null;
}

function readChannel(flow: string): ModoPromo['channel'] {
  const flows = flow.split(',').map((name) => name.trim());
  if (flows.includes('all')) return 'both';
  const online = flows.includes('online');
  const store = flows.some((name) => name !== 'online');
  if (online && store) return 'both';
  return online ? 'online' : 'store';
}

function readCards(rules: RawPromo['trigger_params']): ModoPromo['cards'] {
  const toCards = (list: string[] | undefined, kind: CardKind) =>
    (list ?? []).map((card) => ({ network: CARDS[card] ?? card, kind }));
  const cards = [
    ...toCards(rules.credit_list, 'credit'),
    ...toCards(rules.debit_list, 'debit'),
  ];
  return cards.length > 0 ? cards : [{ network: null, kind: 'wallet' }];
}

// Primero en el nombre; si no dice nada, en las instrucciones
function findIssuers(name: string, howTo: string): string[] {
  for (const text of [name, howTo]) {
    const found = ISSUERS.filter(([pattern]) => pattern.test(text));
    if (found.length > 0) return found.flatMap(([, names]) => names);
  }
  return [ANY_BANK];
}

function pesosToCents(amount: number | undefined): number | null {
  return amount ? Math.round(amount * 100) : null;
}

// La página manda sus datos en pedazos: self.__next_f.push([1,"..."])
function readPageData(html: string): string {
  const pieces: string[] = [];
  for (const [, piece] of html.matchAll(
    /self\.__next_f\.push\((\[.*?\])\)<\/script>/gs,
  )) {
    const text = (JSON.parse(piece) as unknown[])[1];
    if (typeof text === 'string') pieces.push(text);
  }
  return pieces.join('');
}

// Recorta un objeto JSON que está en medio de un texto
function cutObject(text: string, start: number): string {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (char === '\\') i++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error('La página de la promo está cortada');
}

// Los textos largos vienen aparte: "$5a" apunta a 5a:T<largo en bytes>,texto
function resolveText(data: string, value = ''): string {
  if (!/^\$[0-9a-f]+$/.test(value)) return value;
  const mark = new RegExp(`(?:^|[^0-9a-f])${value.slice(1)}:T([0-9a-f]+),`);
  const match = mark.exec(data);
  if (!match) return '';
  return Buffer.from(data.slice(match.index + match[0].length))
    .subarray(0, parseInt(match[1], 16))
    .toString();
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  lt: '<',
  gt: '>',
  '#39': "'",
};

function htmlToText(html: string): string {
  return html
    .replace(/<\/p>|<br\s*\/?>/g, '\n')
    .replace(/<[^<>]*>/g, '')
    .replace(/&([a-z]+|#39);/g, (all, name: string) => ENTITIES[name] ?? all)
    .split('\n')
    .map(cleanText)
    .filter(Boolean)
    .join('\n');
}
