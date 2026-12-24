import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { listQuery } from '@/api/queries';
import { findDrops } from '@/lib/alerts';
import { createStored } from './useStored';
import { useFavorites } from './useFavorites';

// El precio de cada aviso que ya se vio: si vuelve a bajar, avisa de nuevo
const seen = createStored<Record<string, number>>('seen-alerts', {});

// Los favoritos que hoy salen menos que cuando se guardaron
export function useAlerts() {
  const favorites = useFavorites();
  const ids = useMemo(() => favorites.map(({ id }) => id), [favorites]);
  const { data, isLoading } = useQuery(listQuery(ids));
  const seenPrices = seen.useStored();

  const drops = useMemo(
    () => findDrops(favorites, data ?? []),
    [favorites, data],
  );
  const unseen = drops.filter(
    (drop) => drop.cents < (seenPrices[drop.id] ?? Infinity),
  ).length;
  return { drops, unseen, isLoading };
}

export function markAlertsSeen(drops: { id: string; cents: number }[]) {
  const now = Object.fromEntries(drops.map(({ id, cents }) => [id, cents]));
  seen.set({ ...seen.get(), ...now });
}
