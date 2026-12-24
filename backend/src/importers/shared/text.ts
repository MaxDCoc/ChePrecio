// src/importers/shared/text.ts

// Un solo espacio entre palabras (también junta los espacios "duros")
export function cleanText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim();
}

// En minúsculas y sin acentos, para comparar
export function plainText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Null en vez de texto vacío
export function textOrNull(raw: string | undefined): string | null {
  return cleanText(raw ?? '') || null;
}

// "1250.50", "1250,5" o ".60" → centavos. Null si no es un importe.
export function toCents(raw: string | undefined): number | null {
  const text = (raw ?? '').trim().replace(',', '.');
  if (!/^\d*\.?\d+$|^\d+\.$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

const ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  quot: '"',
  lt: '<',
  gt: '>',
  '#39': "'",
};

// Texto plano, con un renglón por párrafo
export function htmlToText(html: string): string {
  return html
    .replace(/<\/p>|<br\s*\/?>/g, '\n')
    .replace(/<[^<>]*>/g, '')
    .replace(/&([a-z]+|#39);/g, (all, name: string) => ENTITIES[name] ?? all)
    .split('\n')
    .map(cleanText)
    .filter(Boolean)
    .join('\n');
}
