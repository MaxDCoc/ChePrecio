import type { ProductResult } from '@/api/types';
import { createStored } from './useStored';

export interface Favorite extends ProductResult {
  savedAt: string;
  // El precio al que quiere que le avisen. Vacío: apenas baje.
  targetCents?: number | null;
}

// Lo máximo que el servidor contesta de una vez
const MAX = 60;
export const favoritesStore = createStored<Favorite[]>('favorites', []);

export const useFavorites = favoritesStore.useStored;
export const setTarget = (id: string, targetCents: number | null) =>
  favoritesStore.set(
    favoritesStore
      .get()
      .map((one) => (one.id === id ? { ...one, targetCents } : one)),
  );

export const useIsFavorite = (id: string) =>
  favoritesStore.useStored().some((favorite) => favorite.id === id);

// Devuelve si quedó guardado
export function toggleFavorite(product: ProductResult): boolean {
  const favorites = favoritesStore.get();
  const others = favorites.filter((favorite) => favorite.id !== product.id);
  const isNew = others.length === favorites.length;
  favoritesStore.set(
    isNew
      ? [{ ...product, savedAt: new Date().toISOString() }, ...others].slice(
          0,
          MAX,
        )
      : others,
  );
  return isNew;
}
