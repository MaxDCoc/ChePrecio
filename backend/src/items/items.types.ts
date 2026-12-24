// src/items/items.types.ts
// Lo que contesta el servidor sobre las cosas de cada uno. La app usa estos
// mismos tipos.

export type EndReason = 'broken' | 'sold' | 'given' | 'lost' | 'replaced';

export interface NamedItem {
  id: number;
  name: string;
}

// Algo que la persona tiene o tuvo
export interface OwnedItem {
  id: string;
  category: NamedItem;
  // Vacía: no se acuerda
  brand: NamedItem | null;
  // El modelo exacto, si lo cargó desde un producto
  product: { id: string; name: string } | null;
  imageUrl: string | null;
  // Cuánto hace que lo tiene, o cuánto le duró
  months: number;
  // Vacío: lo sigue usando
  end: { year: number; reason: EndReason } | null;
  // Lo que suele durar uno así, según los estudios
  usualYears: number | null;
}

// Lo que llega al cargar algo. Con el producto, de ahí salen qué es y la marca.
export interface ItemInput {
  productId?: string | null;
  categoryId?: number | null;
  brandId?: number | null;
  months: number;
  end?: { year: number; reason: EndReason } | null;
}

// Lo que contaron los que tienen o tuvieron uno de esa marca. En cero si
// todavía son pocos: con dos o tres no se puede decir nada.
export interface Experience {
  people: number;
  // Cuántos lo siguen usando
  working: number;
  // A cuántos se les rompió, y a la mitad de ellos antes de cuántos años
  broken: number;
  brokenYears: number | null;
}
