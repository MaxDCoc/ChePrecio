// src/catalog/search-text.ts
import {
  isUniversalCode,
  normalizeCode,
} from '../importers/shared/product-code';
import { SYNONYMS } from './synonyms';

const MAX_TERMS = 8;

// Igual que search_text() en la base: minúsculas y sin acentos
function plainText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Listo para un LIKE: % y _ valen por sí mismos
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

// Las palabras sueltas, tal como se escribieron
export function toSearchWords(text: string): string[] {
  return plainText(text)
    .split(' ')
    .filter(Boolean)
    .slice(0, MAX_TERMS)
    .map(escapeLike);
}

const STREET = /^(av|avda|avenida|calle|cl)$/;

// Las palabras de una dirección: "Av. Rojas, 243" es "rojas" y "243". Cada
// cadena escribe "avenida" a su manera.
export const toAddressWords = (text: string) =>
  toSearchWords(text.replace(/[^\p{L}\p{N}]+/gu, ' ')).filter(
    (word) => !STREET.test(word),
  );

const PATTERNS = SYNONYMS.map(([typed, names]) => ({
  typed: new RegExp(`(?:${typed.source})(?= |$)`, 'y'),
  names: names.map(escapeLike),
}));

// Lo que se busca, parte por parte. Cada parte trae las formas en que puede
// estar escrita en el nombre: "desodorante" también es "antitranspirante".
export function toSearchTerms(text: string): string[][] {
  const typed = plainText(text);
  const terms: string[][] = [];
  let at = 0;
  while (at < typed.length && terms.length < MAX_TERMS) {
    const known = findSynonym(typed, at);
    const end = known?.end ?? endOfWord(typed, at);
    terms.push(known?.names ?? spellings(typed.slice(at, end)));
    at = end + 1;
  }
  return terms;
}

function endOfWord(text: string, at: number): number {
  const space = text.indexOf(' ', at);
  return space === -1 ? text.length : space;
}

// El más largo: "crema dental" gana sobre "crema"
function findSynonym(
  text: string,
  at: number,
): { names: string[]; end: number } | null {
  let best: { names: string[]; end: number } | null = null;
  for (const { typed, names } of PATTERNS) {
    typed.lastIndex = at;
    if (typed.test(text) && typed.lastIndex > (best?.end ?? at)) {
      best = { names, end: typed.lastIndex };
    }
  }
  return best;
}

function spellings(word: string): string[] {
  // "2.25" en los nombres es "2,25", y "500g" puede ser "500 g"
  if (/^\d+[.,]\d+$/.test(word)) {
    return [word.replace(',', '.'), word.replace('.', ',')];
  }
  const size = /^(\d+(?:[.,]\d+)?)([a-z]{1,3})$/.exec(word);
  if (size) return [word, `${size[1]} ${size[2]}`];
  return [escapeLike(singular(word))];
}

const MIN_ROOT = 4;

// "papeles" → "papel": así encuentra los dos
function singular(word: string): string {
  const root = /[lrndjc]es$/.test(word)
    ? word.slice(0, -2)
    : word.replace(/s$/, '');
  return root.length >= MIN_ROOT && /^[a-z]+$/.test(word) ? root : word;
}

// ¿Escribieron el número que está debajo de las barras?
export function readBarcode(text: string): string | null {
  const digits = text.replace(/[\s-]/g, '');
  if (!/^\d{8,14}$/.test(digits)) return null;
  const code = normalizeCode(digits);
  return code && isUniversalCode(code) ? code : null;
}
