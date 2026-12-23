// src/catalog/search-text.ts

// Igual que search_text() en la base: minúsculas y sin acentos.
// Cada palabra queda lista para un LIKE: % y _ valen por sí mismos.
export function toSearchWords(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 8)
    .map((word) => word.replace(/[\\%_]/g, '\\$&'));
}
