// "$ 4.300". Con centavos solo si el precio es chico: en $ 1.494,35 estorban.
// El espacio no se corta: el signo nunca queda solo al final de un renglón.
export function formatMoney(cents: number): string {
  const showCents = cents < 100_000 && cents % 100 !== 0;
  return `$\u00a0${formatNumber(cents / 100, showCents ? 2 : 0)}`;
}

export function formatNumber(value: number, decimals = 0): string {
  const [whole, rest] = value.toFixed(decimals).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, '.');
  return rest ? `${grouped},${rest}` : grouped;
}

// "a 600 m", "a 1,2 km". Con espacios que no se cortan al final del renglón.
export function formatDistance(km: number): string {
  if (km < 0.1) return 'a menos de 100 m';
  if (km < 1) return `a\u00a0${Math.round(km * 10) * 100}\u00a0m`;
  return `a\u00a0${formatNumber(km, km < 10 ? 1 : 0)}\u00a0km`;
}

// "10,7 años", "9 años"
export function formatYears(years: number): string {
  return `${formatNumber(years, Number.isInteger(years) ? 0 : 1)} años`;
}

const JOINERS = new Set(
  'a al c con cc cm d de del e el en gr grs g kg kgs l la las lt lts los m ml mts o para por s sin u un uni x y'.split(
    ' ',
  ),
);

// Las cadenas mandan nombres y direcciones a los gritos: "YERBA PLAYADITO X
// 500 GRS" queda "Yerba Playadito x 500 grs". Los modelos y las siglas cortas
// ("55QNED80", "LG") quedan como están.
export function tidy(text: string): string {
  const trimmedText = text.trim().replace(/\s+/g, ' ');
  const letters = trimmedText.replace(/[^\p{L}]/gu, '');
  const isShouting = letters === letters.toUpperCase();
  return (isShouting ? calm(trimmedText) : trimmedText).replace(
    MEASURE,
    (measure) =>
      // "5G" es la red del celular. Lo demás va con un espacio que no se
      // corta: "1 l" queda siempre junto.
      /^[2-5]G$/.test(measure)
        ? measure
        : measure.toLowerCase().replace(/\s/, '\u00a0'),
  );
}

const MEASURE =
  /(?<![\p{L}\d])\d+([.,]\d+)?\s?(grs?|g|kgs?|lts?|l|ml|cc|cm|mts?|m)(?![\p{L}\d])/giu;

const calm = (text: string) =>
  text
    .split(' ')
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (i > 0 && JOINERS.has(lower.replace(/\./g, ''))) return lower;
      if (/\d/.test(word) || word.length <= 3) return word;
      return lower.replace(/\p{L}/u, (first) => first.toUpperCase());
    })
    .join(' ');

// Sin tildes ni mayúsculas, para comparar lo que se escribe
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const CABA = /^(caba|capital federal|ciudad aut[oó]noma( de)? buenos aires)$/i;

// De una sucursal se muestra la dirección: el nombre que manda la cadena es
// interno y confunde. "AV INDEPENDENCIA 456 456" queda "Av Independencia 456".
export function formatAddress(
  address: string | null,
  locality: string | null,
): string | null {
  const street = titleCase(address ?? '')
    // Algunas cadenas escriben "calle" así: "CL ROJAS 243"
    .replace(/^Cl (?=\d)/, 'Calle ')
    .replace(/^Cl /, '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/(\d+)(\/\d+)+/, '$1')
    .replace(/\b(\d+) \1\b/, '$1');
  const town = titleCase(locality ?? '').replace(/\s*\(\d+\)$/, '');
  const parts = [street, CABA.test(town) ? 'CABA' : town].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

// "Día, Rojas 243"
export const branchName = (chain: string, address: string) =>
  [chain, formatAddress(address, null)].filter(Boolean).join(', ');

const titleCase = (text: string) =>
  text
    .trim()
    .split(/\s+/)
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (i > 0 && JOINERS.has(lower)) return lower;
      return lower.replace(/\p{L}/u, (first) => first.toUpperCase());
    })
    .join(' ');

export const plural = (count: number, one: string, many: string) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;

const UNIT_NAMES = {
  kg: 'por kilo',
  l: 'por litro',
  unit: 'por unidad',
  m: 'por metro',
} as const;

export const unitName = (unit: keyof typeof UNIT_NAMES) => UNIT_NAMES[unit];

const BASES = {
  g: ['kg', 1000],
  ml: ['l', 1000],
  unit: ['unit', 1],
  m: ['m', 1],
} as const;

// El precio por kilo, litro, unidad o metro, como en las góndolas. Si viene
// de a uno, repetiría el precio.
export function unitPrice(
  cents: number,
  amount: number | null,
  unit: keyof typeof BASES | null,
): string | null {
  if (!amount || !unit) return null;
  const [base, perBase] = BASES[unit];
  if (amount === perBase) return null;
  return `${formatMoney(Math.round((cents * perBase) / amount))} ${UNIT_NAMES[base]}`;
}

export type UnitKey = keyof typeof BASES;

// Lo mismo, si ya viene calculado
export const perUnit = (cents: number, unit: UnitKey) =>
  `${formatMoney(cents)} ${UNIT_NAMES[BASES[unit][0]]}`;

// "500 g", "1,5 l", "12 unidades"
export function formatContent(
  amount: number,
  unit: keyof typeof BASES,
): string {
  if (unit === 'unit') return plural(amount, 'unidad', 'unidades');
  if (unit === 'm') return `${trimmed(amount)} m`;
  if (amount < 1000) return `${trimmed(amount)} ${unit}`;
  return `${trimmed(amount / 1000)} ${unit === 'g' ? 'kg' : 'l'}`;
}

// Hasta dos decimales, sin ceros de más
function trimmed(value: number): string {
  const decimals = [0, 1, 2].find((n) => Number(value.toFixed(n)) === value);
  return formatNumber(value, decimals ?? 2);
}
