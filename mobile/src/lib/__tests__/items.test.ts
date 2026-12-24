import type { OwnedItem } from '@/api/types';
import {
  compareWithUsual,
  describeExperience,
  describeItem,
  describeMonths,
  itemName,
} from '../items';

const item = (changes: Partial<OwnedItem> = {}): OwnedItem => ({
  id: 'a',
  category: { id: 1, name: 'Lavarropas' },
  brand: { id: 1, name: 'DREAN' },
  product: null,
  imageUrl: null,
  months: 96,
  end: null,
  usualYears: 10,
  ...changes,
});

it.each([
  [0, 'menos de un mes'],
  [1, '1 mes'],
  [12, '1 año'],
  [16, '1 año y 4 meses'],
  // De ahí en más, solo los años
  [100, '8 años'],
])('%i meses son "%s"', (months, text) => {
  expect(describeMonths(months)).toBe(text);
});

it('dice qué es y qué pasó', () => {
  expect(itemName(item())).toBe('Lavarropas Drean');
  expect(itemName(item({ brand: null }))).toBe('Lavarropas');
  expect(describeItem(item())).toBe('Lo tenés hace 8 años y sigue andando');
  expect(
    describeItem(item({ months: 84, end: { year: 2023, reason: 'broken' } })),
  ).toBe('Te duró 7 años. Se rompió en 2023.');
});

it('lo compara con lo normal solo cuando ya se sabe', () => {
  // Anda, pero todavía no llegó
  expect(compareWithUsual(item())).toBeNull();
  expect(compareWithUsual(item({ usualYears: null }))).toBeNull();
  expect(compareWithUsual(item({ months: 180 }))).toMatchObject({
    isGood: true,
  });
  expect(
    compareWithUsual(
      item({ months: 48, end: { year: 2023, reason: 'broken' } }),
    ),
  ).toMatchObject({ isGood: false });
  // Venderlo antes no dice nada de cuánto dura
  expect(
    compareWithUsual(item({ months: 48, end: { year: 2023, reason: 'sold' } })),
  ).toBeNull();
});

it('resume lo que contó la gente', () => {
  const nobody = { people: 0, working: 0, broken: 0, brokenYears: null };
  expect(describeExperience(nobody, 'DREAN')).toBeNull();
  expect(
    describeExperience(
      { people: 12, working: 8, broken: 3, brokenYears: 6 },
      'DREAN',
    ),
  ).toBe(
    '12 personas contaron cómo les fue con Drean. 8 lo siguen usando. A 3 se les rompió, a la mitad antes de los 6 años.',
  );
  expect(
    describeExperience(
      { people: 5, working: 5, broken: 0, brokenYears: null },
      'DREAN',
    ),
  ).toBe('5 personas contaron cómo les fue con Drean. Todas lo siguen usando.');
});
