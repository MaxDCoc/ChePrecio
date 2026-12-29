// src/catalog/repair-ages.ts
import { brandKey } from '../importers/shared/brand';
import type { RepairAge } from './catalog.types';

// A qué edad pidió ayuda la gente en YoReparo (https://www.yoreparo.com), leído
// el 2026-12-29. No es cuánto dura: muchos se arreglan y siguen. Por eso va
// aparte de la vida útil y no cambia qué conviene.
// Solo entran las marcas con 30 casos o más.
// [categoría, marca, años en promedio, casos]
const REPAIR_AGES: [string, string, number, number][] = [
  ['Heladera', 'Gafa', 8.4, 61],
  ['Heladera', 'Patrick', 5.6, 48],
  ['Heladera', 'Whirlpool', 6.5, 40],
  ['Heladera', 'Philco', 11.3, 31],
  ['Lavarropas', 'Drean', 6.8, 39],
  ['Calefones', 'Orbis', 8.8, 33],
];

const keyOf = (category: string, brand: string) =>
  `${category}|${brandKey(brand)}`;

const BY_BRAND = new Map(
  REPAIR_AGES.map(([category, brand, years, cases]): [string, RepairAge] => [
    keyOf(category, brand),
    { years, cases },
  ]),
);

export function findRepairAge(
  category: string,
  brand: string | null,
): RepairAge | null {
  return (brand && BY_BRAND.get(keyOf(category, brand))) || null;
}
