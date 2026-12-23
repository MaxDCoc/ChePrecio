// src/importers/modo/modo-slugs.ts

const SLUG_CHAINS =
  /an-?onima|\bvea\b|disco|jumbo|cooperativa-?obrera|super-?dia|-dia-|farmacity|simplicity|chango-?mas|\bcoto\b|fravega|naldo|on-?city|carrefour|supermercado|electro/;
const MONTHS = 'ene feb mar abr may jun jul ago sep oct nov dic'.split(' ');

// El mapa del sitio tiene todas las promos de la historia (más de 30.000).
// Se miran solo las de nuestras cadenas y de los últimos meses.
export function isWorthReading(slug: string, today: Date): boolean {
  if (!SLUG_CHAINS.test(slug)) return false;
  const month = findMonth(slug);
  if (month === null) return true;
  const current = today.getUTCFullYear() * 12 + today.getUTCMonth();
  return current - month <= 6;
}

// "carrefour-dic26" o "2612-macro-coto" → mes contado desde el año cero
function findMonth(slug: string): number | null {
  const named =
    /(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*-?(\d\d)\b/.exec(
      slug,
    );
  if (named) return (2000 + Number(named[2])) * 12 + MONTHS.indexOf(named[1]);
  const numbered = /\b(2\d)(0[1-9]|1[0-2])\b/.exec(slug);
  if (numbered) {
    return (2000 + Number(numbered[1])) * 12 + Number(numbered[2]) - 1;
  }
  return null;
}
