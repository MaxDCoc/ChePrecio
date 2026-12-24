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
  // De qué parte de la tienda salió: "Congelados / Helados". Dos secciones
  // distintas pueden darle el mismo nombre a su categoría.
  section: string;
  kind: CategoryKind;
  // La categoría ya es una de las nuestras: no hay que traducirla
  isOwnCategory: boolean;
  // Un remedio: se compara dónde sale menos, nunca cuál conviene tomar
  isMedicine: boolean;
  model: string | null;
}

// "Venta bajo receta / Sistema nervioso" no le dice nada a nadie
const MEDICINES: [section: RegExp, category: string][] = [
  [/bajo receta|con receta/i, 'Medicamentos con receta'],
  [/medicament|venta libre/i, 'Medicamentos de venta libre'],
];

const findMedicine = (path: string[]) =>
  MEDICINES.find(([section]) => path.some((name) => section.test(name)))?.[1];

// Nombres que solos no dicen nada: "Jugos / Listos", "Perros / Secos"
const VAGUE =
  /^(otr[oa]s|varios|sets?|secos|h[uú]medos|listos|frescos|l[ií]quidos|(en )?polvo|dulces|salad[oa]s|comunes|especiales|cl[aá]sic[oa]s|enter[oa]s|descremad[oa]s|light|premium|natural(es)?|refrigerad[oa]s|congelad[oa]s|saborizad[oa]s|importad[oa]s|nacional(es)?|rubias|rojas|negras|infantil(es)?|adultos|hombres?|mujer(es)?|damas?|caballeros?|kids|femenin[oa]s?|masculin[oa]s?|secas|en saquitos|(en )?aerosol(es)?|en barra.*|roll.?on|multiuso|convencionales|rostro|cuerpo|ojos|labios|facial(es)?|corporal(es)?|limpieza|hidrataci[oó]n|tratamientos?|accesorios|niñ[oa]s|beb[eé]s?)$/i;

// La gama y la presentación no dicen qué es: "Labiales / Premium / Regular"
const NOT_A_THING =
  /^(regular|general|premium|low cost|semiselectiv[oa]s|masiv[oa]s|combos?|estuches?|cofres?|ed(ici[oó]n)?\.? limitada)$/i;

// En "Calzado / Dama" hay ojotas y medias: qué es lo dice solo el nombre
const FOOTWEAR: [words: RegExp, category: string][] = [
  [/^ojotas?\b/i, 'Ojotas'],
  [/^(medias?|soq(uetes?)?|panty|invisibles?|antideslizantes?)\b/i, 'Medias'],
];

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
  // Lo que está en una categoría que no es la suya queda sin categoría
  const medicine = findMedicine(offer.path);
  const category =
    medicine ?? (device ? (isDevice ? device : '') : nameCategory(offer));
  return {
    ...offer,
    category,
    section: [...offer.path, category].join(' / '),
    kind,
    isOwnCategory: isDevice,
    isMedicine: medicine !== undefined,
    model,
  };
}

// El último nombre de la ruta. Si es ambiguo, con el de arriba adelante:
// "Limpieza: lavavajillas" es el detergente, no el aparato.
function nameCategory({ path, name }: OnlineOffer): string {
  const things = path.filter((part) => !NOT_A_THING.test(part));
  const last = things.at(-1) ?? path.at(-1) ?? '';
  const parent = things.at(-2);
  if (!parent || !(VAGUE.test(last) || isDeviceName(last))) return last;
  if (/^calzado/i.test(parent)) {
    const type = FOOTWEAR.find(([words]) => words.test(name));
    if (type) return type[1];
  }
  return `${parent}: ${last.toLowerCase()}`;
}

export interface CategorizedOffer {
  // La categoría que le pone la tienda
  category: string;
  section: string;
  isOwnCategory: boolean;
  // La que ya tiene el producto, si otra tienda lo clasificó antes
  current: string | null;
}

const MIN_PRODUCTS = 3;

// Qué parte de la sección tiene que votar por la ganadora. Sin esto, 4 medias
// conocidas mandaban a "Medias" una sección con 125 ojotas.
const MIN_SHARE = 1 / 20;

// Cada tienda clasifica a su manera: lo que una llama "Yerba mate" otra lo
// llama "Yerbas". Se traduce mirando los productos que están en las dos: si
// la mayoría de las "Yerbas" ya están en "Yerba mate", todas van ahí.
// Cada sección decide por su lado: los "Helados" de "Repostería" son polvo para
// preparar, y los de "Congelados" no. Devuelve la categoría de cada sección.
// Las que no aparecen en el resultado son muy chicas: se ignoran.
export function translateCategories(
  offers: CategorizedOffer[],
  existing: string[],
): Map<string, string> {
  const sections = new Map<string, { category: string; votes: Vote[] }>();
  // Los votos de todas las secciones que usan el mismo nombre
  const byName = new Map<string, Vote[]>();
  for (const { section, category, isOwnCategory, current } of offers) {
    if (isOwnCategory || !category) continue;
    const votes = sections.get(section)?.votes ?? [];
    votes.push(current);
    sections.set(section, { category, votes });
    const sameName = byName.get(category) ?? [];
    sameName.push(current);
    byName.set(category, sameName);
  }

  const byKey = new Map(existing.map((name) => [categoryKey(name), name]));
  const translations = new Map<string, string>();
  // De la más grande a la más chica: "Aerosoles" le da el nombre a "Aerosol"
  const bySize = [...sections].sort(
    ([, a], [, b]) => b.votes.length - a.votes.length,
  );
  for (const [section, { category, votes }] of bySize) {
    const key = categoryKey(category);
    const sameName = byName.get(category) ?? [];
    // Una sección con uno o dos productos no alcanza para decidir sola
    const translation =
      findWinner(votes.length < MIN_PRODUCTS ? sameName : votes) ??
      byKey.get(key);
    if (translation) {
      translations.set(section, translation);
    } else if (sameName.length >= MIN_PRODUCTS) {
      translations.set(section, category);
      byKey.set(key, category);
    }
  }
  return translations;
}

// La categoría que ya tiene un producto, o null si todavía no tiene
type Vote = string | null;

function findWinner(votes: Vote[]): string | null {
  const counts = new Map<string, number>();
  for (const vote of votes) {
    if (vote !== null) counts.set(vote, (counts.get(vote) ?? 0) + 1);
  }
  const known = [...counts.values()].reduce((a, b) => a + b, 0);
  const [best] = [...counts].sort((a, b) => b[1] - a[1]);
  if (!best) return null;
  const [name, count] = best;
  const wins =
    count >= MIN_PRODUCTS &&
    count / known >= 0.5 &&
    count / votes.length >= MIN_SHARE;
  return wins ? name : null;
}

// La misma clave para "Conservas de pescado" y "Conservas De Pescados"
export function categoryKey(name: string): string {
  return brandKey(name)
    .split(' ')
    .filter((word) => !['y', 'de', 'del', 'para'].includes(word))
    .map((word) => word.replace(/(?<=[^aeiou])es$|s$/, ''))
    .join(' ');
}
