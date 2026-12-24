import type { ProductResult } from '@/api/types';
import { createStored } from './useStored';

export interface Favorite extends ProductResult {
  // "cents" es lo que salía al guardarlo: contra eso se ve si bajó
  savedAt: string;
}

// Lo máximo que el servidor contesta de una vez
const MAX = 60;
const stored = createStored<Favorite[]>('favorites', []);

export const useFavorites = stored.useStored;
export const useIsFavorite = (id: string) =>
  stored.useStored().some((favorite) => favorite.id === id);

// Devuelve si quedó guardado
export function toggleFavorite(product: ProductResult): boolean {
  const favorites = stored.get();
  const others = favorites.filter((favorite) => favorite.id !== product.id);
  const isNew = others.length === favorites.length;
  stored.set(
    isNew
      ? [{ ...product, savedAt: new Date().toISOString() }, ...others].slice(
          0,
          MAX,
        )
      : others,
  );
  return isNew;
}
