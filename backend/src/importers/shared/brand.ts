// src/importers/shared/brand.ts

const NOT_A_BRAND = new Set([
  '',
  'sin marca',
  'sm',
  's m',
  'generico',
  'na',
  'n a',
  'varios',
  'otras marcas',
  'otros',
  'unknown',
  's d',
  'sin datos',
]);

// La misma clave para "CAÑUELAS" y "Canuelas", o "Coca-Cola" y "COCA COLA"
export function brandKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’´`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Null cuando la cadena no informa una marca de verdad
export function cleanBrand(raw: string): string | null {
  const name = raw.replace(/\s+/g, ' ').trim();
  // Algunas tiendas mandan su código interno: "102". Pero "1882" es un fernet.
  if (/^\d{1,3}$/.test(name)) return null;
  return NOT_A_BRAND.has(brandKey(name)) ? null : name;
}
