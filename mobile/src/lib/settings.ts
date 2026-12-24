import type {
  ProductResult,
  SavedAppearance,
  SavedFavorite,
  SavedItem,
} from '@/api/types';
import type { Favorite } from '@/hooks/useFavorites';
import type { BasketItem } from './basket';

const MAX = 60;

// Lo de la cuenta primero, y después lo que solo estaba en este dispositivo
export const joinNames = <T extends string>(here: T[], saved: T[]): T[] => [
  ...new Set([...saved, ...here]),
];

function joinById<T extends { id: string }>(
  here: T[],
  saved: T[],
  pick: (a: T, b: T) => T,
): T[] {
  const joined = new Map(saved.map((item) => [item.id, item]));
  for (const item of here) {
    const other = joined.get(item.id);
    joined.set(item.id, other ? pick(item, other) : item);
  }
  return [...joined.values()].slice(0, MAX);
}

export const joinFavorites = (here: SavedFavorite[], saved: SavedFavorite[]) =>
  joinById(here, saved, (a, b) => (a.savedAt > b.savedAt ? a : b)).sort(
    (a, b) => b.savedAt.localeCompare(a.savedAt),
  );

export const joinItems = (here: SavedItem[], saved: SavedItem[]) =>
  joinById(here, saved, (a, b) => (a.quantity > b.quantity ? a : b));

// A la cuenta va lo mínimo: el nombre y la foto ya están en el catálogo
export const packFavorites = (favorites: Favorite[]): SavedFavorite[] =>
  favorites.map(({ id, cents, savedAt, targetCents }) => ({
    id,
    cents,
    savedAt,
    targetCents: targetCents ?? null,
  }));

export const packItems = (items: BasketItem[]): SavedItem[] =>
  items.map(({ id, quantity }) => ({ id, quantity }));

type Known = Pick<ProductResult, 'id'>;

// Completa lo que vino de la cuenta con lo que ya se sabe de cada producto. Los
// que no están en el dispositivo se piden al servidor.
export async function fill<S extends { id: string }, P extends Known>(
  saved: S[],
  known: P[],
  load: (ids: string[]) => Promise<P[]>,
): Promise<(P & S)[]> {
  const products = new Map(known.map((product) => [product.id, product]));
  const missing = saved.map(({ id }) => id).filter((id) => !products.has(id));
  if (missing.length > 0) {
    for (const product of await load(missing)) {
      products.set(product.id, product);
    }
  }
  return saved.flatMap((item) => {
    const product = products.get(item.id);
    return product ? [{ ...product, ...item }] : [];
  });
}

// Un tema que ya no existe no puede dejar la app sin colores
export const isAppearance = (
  { mode, light, dark }: SavedAppearance,
  themes: Record<string, { isDark: boolean }>,
) =>
  ['light', 'dark', 'auto'].includes(mode) &&
  themes[light]?.isDark === false &&
  themes[dark]?.isDark === true;
