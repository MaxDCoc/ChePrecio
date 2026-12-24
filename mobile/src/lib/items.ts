import type { EndReason, Experience, OwnedItem } from '@/api/types';
import { formatNumber, formatYears, plural, tidy } from './format';

export const REASONS: { id: EndReason; label: string; past: string }[] = [
  { id: 'broken', label: 'Se rompió', past: 'Se rompió' },
  { id: 'replaced', label: 'Lo cambié por otro', past: 'Lo cambiaste' },
  { id: 'sold', label: 'Lo vendí', past: 'Lo vendiste' },
  { id: 'given', label: 'Lo regalé', past: 'Lo regalaste' },
  { id: 'lost', label: 'Lo perdí', past: 'Lo perdiste' },
];

// Hasta dos años importan los meses; de ahí en más nadie se los acuerda
export const MAX_YEARS_WITH_MONTHS = 2;

// "8 años", "1 año y 4 meses", "3 meses"
export function describeMonths(total: number): string {
  const years = Math.floor(total / 12);
  const months = total % 12;
  const parts = [
    years > 0 && plural(years, 'año', 'años'),
    months > 0 &&
      years <= MAX_YEARS_WITH_MONTHS &&
      plural(months, 'mes', 'meses'),
  ].filter(Boolean);
  return parts.join(' y ') || 'menos de un mes';
}

// "Lavarropas Drean"
export const itemName = ({ category, brand, product }: OwnedItem) =>
  product
    ? tidy(product.name)
    : [category.name, brand && tidy(brand.name)].filter(Boolean).join(' ');

// "Lo tenés hace 8 años y sigue andando", "Duró 7 años. Se rompió en 2023."
export function describeItem({ months, end }: OwnedItem): string {
  const time = describeMonths(months);
  if (!end) return `Lo tenés hace ${time} y sigue andando`;
  const reason = REASONS.find(({ id }) => id === end.reason);
  return `Te duró ${time}. ${reason?.past ?? 'Lo dejaste'} en ${end.year}.`;
}

// Contra lo que suelen durar. Vacío si no hay con qué comparar, o si todavía
// anda y no llegó: falta para saberlo.
export function compareWithUsual({
  months,
  end,
  usualYears,
}: OwnedItem): { text: string; isGood: boolean } | null {
  if (!usualYears) return null;
  const years = months / 12;
  const difference = years - usualYears;
  const usual = formatYears(usualYears);
  if (Math.abs(difference) < 1 && (end || difference > 0)) {
    return { text: `Lo normal: ${usual}`, isGood: true };
  }
  if (difference > 0) {
    return { text: `Más de lo normal, que son ${usual}`, isGood: true };
  }
  return end?.reason === 'broken'
    ? { text: `Menos de lo normal, que son ${usual}`, isGood: false }
    : null;
}

// Lo que contó la gente, en una frase
export function describeExperience(
  { people, working, broken, brokenYears }: Experience,
  brand: string,
): string | null {
  if (people === 0) return null;
  const parts = [
    `${formatNumber(people)} personas contaron cómo les fue con ${tidy(brand)}.`,
    working > 0 &&
      `${working === people ? 'Todas lo siguen' : plural(working, 'lo sigue', 'lo siguen')} usando.`,
    broken > 0 &&
      brokenYears !== null &&
      (broken === 1
        ? `A 1 se le rompió, a los ${formatYears(brokenYears)}.`
        : `A ${formatNumber(broken)} se les rompió, a la mitad antes de los ${formatYears(brokenYears)}.`),
  ];
  return parts.filter(Boolean).join(' ');
}
