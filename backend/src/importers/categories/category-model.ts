// src/importers/categories/category-model.ts
import { brandKey } from '../shared/brand';
import { checkDevice, isDeviceName } from '../online/durables';

export interface NamedProduct {
  name: string;
  brand: string | null;
}

export interface Example extends NamedProduct {
  category: string;
}

// Con menos productos no se aprende nada de una categoría
const MIN_EXAMPLES = 5;

// Cuánta ventaja le tiene que sacar la mejor categoría a la segunda, de 0 a 1.
// Medido con 6.600 productos que ya tenían categoría: con 0,2 acierta 9 de
// cada 10. Más bajo clasifica más productos, pero se equivoca más.
const MIN_LEAD = 0.2;

// Deduce la categoría de un producto por su nombre y su marca, mirando cómo
// se llaman los que ya están clasificados. Cada palabra vota por las
// categorías donde aparece: "yerba" pesa mucho porque está en una sola; "con
// limón", casi nada.
export class CategoryModel {
  // De cada palabra, en cuántos productos de cada categoría aparece
  private readonly words = new Map<string, Map<string, number>>();
  private readonly categories: number;

  constructor(examples: Example[]) {
    const sizes = new Map<string, number>();
    for (const { category } of examples) add(sizes, category);

    const useful = examples.filter(
      ({ category }) => (sizes.get(category) ?? 0) >= MIN_EXAMPLES,
    );
    this.categories = new Set(useful.map(({ category }) => category)).size;
    for (const example of useful) {
      for (const word of findClues(example)) {
        const counts = this.words.get(word) ?? new Map<string, number>();
        add(counts, example.category);
        this.words.set(word, counts);
      }
    }
  }

  // Null si no está claro
  estimate(product: NamedProduct): string | null {
    const scores = new Map<string, number>();
    let possible = 0;
    for (const word of findClues(product)) {
      const counts = this.words.get(word);
      const seen = counts ? sum(counts.values()) : 0;
      if (!counts || seen < 2) {
        // Una palabra que no se conoce puede ser justo la importante
        if (/^[a-z]+$/.test(word)) possible += Math.log(this.categories) / 2;
        continue;
      }
      const weight = Math.log(1 + this.categories / counts.size);
      possible += weight;
      for (const [category, count] of counts) {
        const score = (weight * count) / (seen + 2);
        scores.set(category, (scores.get(category) ?? 0) + score);
      }
    }

    const [best, second] = [...scores].sort((a, b) => b[1] - a[1]);
    if (!best) return null;
    const [category, score] = best;
    if ((score - (second?.[1] ?? 0)) / possible < MIN_LEAD) return null;
    // Una funda o un soporte dicen "TV" en el nombre, pero no son uno
    const isWrong =
      isDeviceName(category) &&
      checkDevice(category, product.name) !== 'device';
    return isWrong ? null : category;
  }
}

// Lo que se mira de un producto: cada palabra, cada par de palabras seguidas,
// con cuál empieza y la marca
function findClues({ name, brand }: NamedProduct): Set<string> {
  const found: string[] = brandKey(name).match(/[a-z]{3,}/g) ?? [];
  // En singular: "yerbas" y "yerba" son la misma
  const words = found.map((word) => word.replace(/(?<=[^aeiou])es$|s$/, ''));
  const pairs = words.slice(1).map((word, i) => `${words[i]} ${word}`);
  const clues = new Set([...words, ...pairs]);
  if (words.length > 0) clues.add(`^${words[0]}`);
  if (brand) clues.add(`marca:${brandKey(brand)}`);
  return clues;
}

function add(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function sum(numbers: Iterable<number>): number {
  let total = 0;
  for (const number of numbers) total += number;
  return total;
}
