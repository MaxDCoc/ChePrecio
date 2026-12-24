// src/importers/brands/brand-vocabulary.ts
import { brandKey } from '../shared/brand';

export interface BrandedProduct {
  name: string;
  brandId: number | null;
  // La clave de la marca que tiene hoy: "tcl"
  brand: string | null;
  categoryId: number;
}

interface KnownBrand {
  id: number;
  words: string[];
  // En cuántos productos la marca también figura en el nombre
  total: number;
  byCategory: Map<number, number>;
}

// Desde acá el nombre habla de otro producto: "Cable para notebook HP"
const STOP_WORDS = new Set(['para', 'compatible', 'compatibles', 'mod']);

// Las tiendas a veces eligen mal la marca: un televisor TCL cargado como
// "Suka". El vocabulario aprende las marcas de los productos que la llevan en
// el nombre y corrige a los que nombran una pero dicen ser de otra.
export class BrandVocabulary {
  private readonly byFirstWord = new Map<string, KnownBrand[]>();

  constructor(products: Iterable<BrandedProduct>) {
    const known = new Map<number, KnownBrand>();
    for (const { name, brandId, brand, categoryId } of products) {
      if (brandId === null || !brand || !mentions(name, brand)) continue;
      const entry: KnownBrand = known.get(brandId) ?? {
        id: brandId,
        words: brand.split(' '),
        total: 0,
        byCategory: new Map(),
      };
      entry.total++;
      entry.byCategory.set(
        categoryId,
        (entry.byCategory.get(categoryId) ?? 0) + 1,
      );
      known.set(brandId, entry);
    }
    for (const entry of known.values()) {
      const same = this.byFirstWord.get(entry.words[0]) ?? [];
      this.byFirstWord.set(entry.words[0], [...same, entry]);
    }
  }

  // La marca que corresponde. La misma que tiene si el nombre no la contradice.
  brandOf(product: BrandedProduct): number | null {
    const { name, brandId, brand, categoryId } = product;
    if (brand && mentions(name, brand)) return brandId;
    const all = brandKey(name).split(' ');
    const end = all.findIndex((word) => STOP_WORDS.has(word));
    const words = end === -1 ? all : all.slice(0, end);
    for (let i = 0; i < words.length; i++) {
      const found = (this.byFirstWord.get(words[i]) ?? [])
        .filter((one) => one.words.every((word, n) => words[i + n] === word))
        .filter((one) => isTrusted(one, categoryId))
        .sort((a, b) => b.words.length - a.words.length || b.total - a.total);
      if (found.length > 0) return found[0].id;
    }
    return brandId;
  }
}

// "KOH-I-NOOR" y "Kohinoor" son la misma
function mentions(name: string, brand: string): boolean {
  const key = brandKey(name);
  return (
    ` ${key} `.includes(` ${brand} `) ||
    (brand.length > 4 &&
      key.replaceAll(' ', '').includes(brand.replaceAll(' ', '')))
  );
}

// Una palabra suelta puede ser casualidad: "2.7 HP" es la potencia. Por eso la
// marca tiene que vender ese tipo de producto, o ser conocida en varios.
function isTrusted(brand: KnownBrand, categoryId: number): boolean {
  if ((brand.byCategory.get(categoryId) ?? 0) >= 3) return true;
  return (
    brand.total >= 5 &&
    brand.byCategory.size >= 2 &&
    brand.words.join('').length >= 4
  );
}
