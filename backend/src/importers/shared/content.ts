// src/importers/shared/content.ts
import type { ContentUnit } from '../../entities';

export interface Content {
  amount: number;
  unit: ContentUnit;
}

// Cada cadena escribe las unidades a su manera
const UNITS: Record<string, [ContentUnit, number]> = {
  ml: ['ml', 1],
  cc: ['ml', 1],
  cm3: ['ml', 1],
  cl: ['ml', 10],
  l: ['ml', 1000],
  lt: ['ml', 1000],
  lts: ['ml', 1000],
  litro: ['ml', 1000],
  litros: ['ml', 1000],
  g: ['g', 1],
  gr: ['g', 1],
  grs: ['g', 1],
  grm: ['g', 1],
  gramos: ['g', 1],
  kg: ['g', 1000],
  kgr: ['g', 1000],
  kgs: ['g', 1000],
  kgm: ['g', 1000],
  kilo: ['g', 1000],
  m: ['m', 1],
  mt: ['m', 1],
  mts: ['m', 1],
};

const NUMBER = String.raw`\d+(?:[.,]\d+)?`;
const NAME_UNITS =
  'ml|cc|cm3|cl|lts?|litros?|l|grs?|gramos|g|kgs?|kilo|kgr|mts?';
// "270 CC", "x1kg", "1,5 LT" y también paquetes: "6X473 ML"
const SIZE = new RegExp(
  String.raw`(?:(\d{1,2})\s*x\s*)?(${NUMBER})\s*(${NAME_UNITS})(?![a-z0-9])`,
  'gi',
);
const COUNT = /(?:x\s*)?(\d{1,4})\s*(?:unidades|unid|uni|un|u)(?![a-z0-9])/i;
// "PACK X 4" suelto: no se sabe si el tamaño es de uno o del total
const LOOSE_PACK = /(?:pack|pck)\s*x?\s*\d+(?!\s*x)/i;

// Más que esto no es un envase de venta al público
const MAX: Record<ContentUnit, number> = {
  ml: 50_000,
  g: 50_000,
  unit: 2_000,
  m: 1_000,
};

// Cuánto trae el envase. Primero se busca en el nombre, porque varias
// cadenas informan "1 unidad" para todo. Null = no se sabe.
export function findContent(
  name: string,
  presentationAmount: number,
  presentationUnit: string,
): Content | null {
  const sizes = [...name.matchAll(SIZE)];
  if (sizes.length > 0 && LOOSE_PACK.test(name)) return null;

  for (const [, times, amount, unit] of sizes.reverse()) {
    // "4G" es la red de un celular, no cuatro gramos
    if (unit === 'G' && toNumber(amount) < 10) continue;
    const content = toContent(toNumber(amount) * Number(times ?? 1), unit);
    if (content) return content;
  }

  const count = COUNT.exec(name);
  if (count && Number(count[1]) > 1) return check(Number(count[1]), 'unit');

  const fromStore = toContent(presentationAmount, presentationUnit);
  // "1 gr" o "1 ml" es relleno
  return fromStore && fromStore.amount > 1 ? fromStore : null;
}

function toNumber(text: string): number {
  return Number(text.replace(',', '.'));
}

function toContent(amount: number, rawUnit: string): Content | null {
  const known = UNITS[rawUnit.toLowerCase().replace(/[^a-z0-9]/g, '')];
  return known ? check(amount * known[1], known[0]) : null;
}

function check(amount: number, unit: ContentUnit): Content | null {
  const rounded = Math.round(amount * 100) / 100;
  return rounded > 0 && rounded <= MAX[unit] ? { amount: rounded, unit } : null;
}
