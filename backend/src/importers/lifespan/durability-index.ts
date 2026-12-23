// src/importers/lifespan/durability-index.ts
import { parse } from 'csv-parse/sync';
import { brandKey } from '../shared/brand';

// Índice de durabilidad: puntaje oficial de 0 a 10 que Francia exige desde
// 2025 para vender televisores y lavarropas. Lo calcula cada fabricante con
// las reglas del Estado.
export interface DurabilityScore {
  category: string;
  brand: string;
  model: string;
  score: number;
  reliability: number;
  repairability: number;
}

export const DURABILITY_SOURCE = {
  name: 'Índice de durabilidad (Francia)',
  kind: 'lifespan',
  url: 'https://www.data.gouv.fr/datasets/fichiers-consolides-des-donnees-respectant-le-schema-indice-de-durabilite-lave-linge',
  license: 'Licence Ouverte 2.0',
};

// El Estado junta los archivos de los fabricantes en uno por producto. El de
// LG queda afuera porque escribe las fechas distinto: se baja aparte.
const FILE = 'https://www.data.gouv.fr/api/1/datasets/r';
export const DURABILITY_FILES = [
  `${FILE}/3df7e799-cba8-4f74-b33c-6d9db9b6361e`,
  `${FILE}/53b4d56e-5e23-4e52-9527-9921ef1934d0`,
  `${FILE}/67068aa6-4893-43c9-b8dd-12760dee8fe5`,
  `${FILE}/f73c5647-6289-4b4f-b5ce-baeb00fdfbe3`,
];

const CATEGORIES: [RegExp, string][] = [
  [/^t.+viseur$/i, 'Televisor'],
  [/^lave.linge$/i, 'Lavarropas'],
];

// Empresa que publica → marca. Solo las que también se venden acá y son del
// mismo fabricante: Toshiba, JVC o Telefunken son otra empresa en cada país.
// Electrolux y Haier publican varias marcas juntas: se separan por el código.
const BRANDS: [string, string, RegExp?][] = [
  ['samsung', 'Samsung'],
  ['lg', 'LG'],
  ['hisense', 'Hisense'],
  ['sony', 'Sony'],
  ['panasonic', 'Panasonic'],
  ['xiaomi', 'Xiaomi'],
  ['tcl', 'TCL'],
  ['whirlpool', 'Whirlpool'],
  ['beko', 'Beko'],
  ['bosch', 'Bosch'],
  ['siemens', 'Siemens'],
  ['miele', 'Miele'],
  ['electrolux', 'Electrolux', /^EW/],
  ['electrolux', 'AEG', /^L/],
  ['haier', 'Candy', /^(TCA|CS|RO|GD|BP|BS|EY)/],
];

export function readScores(file: Buffer): DurabilityScore[] {
  const text = decode(file);
  const rows: Record<string, string>[] = parse(text, {
    columns: true,
    bom: true,
    delimiter: text.slice(0, text.indexOf('\n')).includes(';') ? ';' : ',',
    relax_column_count: true,
    skip_empty_lines: true,
  });
  // Si un modelo se volvió a publicar, vale el puntaje más nuevo
  rows.sort((a, b) => compare(a.date_calcul, b.date_calcul));
  const scores = new Map<string, DurabilityScore>();
  for (const row of rows) {
    const score = readScore(row);
    if (score) scores.set(`${score.brand}|${score.model}`, score);
  }
  return [...scores.values()];
}

function readScore(row: Record<string, string>): DurabilityScore | null {
  const model = cleanModel(row.nom_modele);
  const category = CATEGORIES.find(([pattern]) =>
    pattern.test(row.categorie_produit.trim()),
  )?.[1];
  const company = brandKey(row.nom_metteur_sur_le_marche).split(' ')[0];
  const brand = BRANDS.find(
    ([name, , code]) => name === company && (!code || code.test(model)),
  )?.[1];
  const [score, reliability, repairability] = [
    row.note_id,
    row.note_fiabilite,
    row.note_reparabilite,
  ].map(toScore);
  if (!model || !category || !brand) return null;
  if (score === null || reliability === null || repairability === null) {
    return null;
  }
  return { category, brand, model, score, reliability, repairability };
}

// Algunos agregan su número interno: "31020257 - CS 1411TXME/FR",
// "W0M11WADSFR_859993363430"
function cleanModel(raw: string): string {
  return raw
    .trim()
    .replace(/^\d{6,}\s*-\s*/, '')
    .replace(/[\s_-]+\d{8,}$/, '')
    .toUpperCase();
}

// "7,4" o "7.4"
function toScore(raw: string): number | null {
  const value = Number(raw.replace(',', '.'));
  return raw.trim() && value >= 0 && value <= 10 ? value : null;
}

function compare(a: string, b: string): number {
  return Number(a > b) - Number(a < b);
}

// Cada fabricante guarda su archivo como quiere
function decode(file: Buffer): string {
  const text = file.toString('utf8');
  return text.includes('\uFFFD') ? file.toString('latin1') : text;
}
