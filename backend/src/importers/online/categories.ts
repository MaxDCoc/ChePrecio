// src/importers/online/categories.ts
import { brandKey } from '../shared/brand';
import {
  type CategoryKind,
  checkDevice,
  findDurableCategory,
  findModel,
  isDeviceName,
  sectionKind,
} from './durables';
import type { OnlineOffer } from './offer';

export interface ClassifiedOffer extends OnlineOffer {
  category: string;
  kind: CategoryKind;
  // La categoría ya es una de las nuestras: no hay que traducirla
  isOwnCategory: boolean;
  model: string | null;
}

// Nombres que solos no dicen nada: "Jugos / Listos", "Perros / Secos"
const VAGUE =
  /^(otr[oa]s|varios|sets?|secos|h[uú]medos|listos|frescos|l[ií]quidos|(en )?polvo|dulces|salad[oa]s|comunes|especiales|cl[aá]sic[oa]s|enter[oa]s|descremad[oa]s|light|premium|natural(es)?|refrigerad[oa]s|congelad[oa]s|saborizad[oa]s|importad[oa]s|nacional(es)?|rubias|rojas|negras|infantil(es)?|adultos|hombres?|mujer(es)?|damas?|caballeros?|kids|femenin[oa]s?|masculin[oa]s?|secas|en saquitos|multiuso|niñ[oa]s|beb[eé]s?)$/i;

// Null si no sirve para comparar: un combo, un usado, o algo que no se sabe
// bien qué es
export function classify(offer: OnlineOffer): ClassifiedOffer | null {
  const device = findDurableCategory(offer.path);
  const check = device && checkDevice(device, offer.name);
  if (check === 'not comparable') return null;

  const isDevice = check === 'device';
  const kind = device ? 'durable' : sectionKind(offer.path[0] ?? '');
  const model = isDevice
    ? (findModel(offer.modelField ?? '') ?? findModel(offer.name))
    : null;
  // Un aparato sin código de barras ni modelo no se puede comparar con el de
  // otra tienda. Con la comida suelta (tomates, asado) alcanza el nombre.
  if (!offer.barcode && !model && kind === 'durable') return null;
  return {
    ...offer,
    // Lo que está en una categoría que no es la suya queda sin categoría
    category: device ? (isDevice ? device : '') : nameCategory(offer.path),
    kind,
    isOwnCategory: isDevice,
    model,
  };
}

// El último nombre de la ruta. Si es ambiguo, con el de arriba adelante:
// "Limpieza: lavavajillas" es el detergente, no el aparato.
function nameCategory(path: string[]): string {
  const last = path.at(-1) ?? '';
  const parent = path.at(-2);
  if (!parent || !(VAGUE.test(last) || isDeviceName(last))) return last;
  return `${parent}: ${last.toLowerCase()}`;
}

export interface CategorizedOffer {
  // La categoría que le pone la tienda
  category: string;
  isOwnCategory: boolean;
  // La que ya tiene el producto, si otra tienda lo clasificó antes
  current: string | null;
}

const MIN_PRODUCTS = 3;

// Cada tienda clasifica a su manera: lo que una llama "Yerba mate" otra lo
// llama "Yerbas". Se traduce mirando los productos que están en las dos: si
// la mayoría de las "Yerbas" ya están en "Yerba mate", todas van ahí.
// Las categorías que no aparecen en el resultado son muy chicas: se ignoran.
export function translateCategories(
  offers: CategorizedOffer[],
  existing: string[],
): Map<string, string> {
  const votes = new Map<string, (string | null)[]>();
  for (const { category, isOwnCategory, current } of offers) {
    if (isOwnCategory || !category) continue;
    const list = votes.get(category) ?? [];
    list.push(current);
    votes.set(category, list);
  }

  const byKey = new Map(existing.map((name) => [categoryKey(name), name]));
  const translations = new Map<string, string>();
  // De la más grande a la más chica: "Aerosoles" le da el nombre a "Aerosol"
  const bySize = [...votes].sort((a, b) => b[1].length - a[1].length);
  for (const [category, list] of bySize) {
    const key = categoryKey(category);
    const translation = findWinner(list) ?? byKey.get(key);
    if (translation) {
      translations.set(category, translation);
    } else if (list.length >= MIN_PRODUCTS) {
      translations.set(category, category);
      byKey.set(key, category);
    }
  }
  return translations;
}

function findWinner(votes: (string | null)[]): string | null {
  const counts = new Map<string, number>();
  for (const vote of votes) {
    if (vote !== null) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!best) return null;
  const [name, count] = best;
  return count >= MIN_PRODUCTS && count / total >= 0.5 ? name : null;
}

// La misma clave para "Conservas de pescado" y "Conservas De Pescados"
export function categoryKey(name: string): string {
  return brandKey(name)
    .split(' ')
    .filter((word) => !['y', 'de', 'del', 'para'].includes(word))
    .map((word) => word.replace(/(?<=[^aeiou])es$|s$/, ''))
    .join(' ');
}
