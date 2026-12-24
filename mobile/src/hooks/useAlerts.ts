import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { checkPrices, logsStore, seenStore } from '@/alerts/watch';
import { near } from '@/api/queries';
import {
  type Drop,
  findChange,
  findDrops,
  findLog,
  isNew,
  tell,
} from '@/lib/alerts';
import { useFavorites } from './useFavorites';
import { usePlace } from './usePlace';

// Los favoritos con lo que salen hoy en la zona, y cuáles bajaron
export function useAlerts() {
  const favorites = useFavorites();
  const place = usePlace();
  const logs = logsStore.useStored();
  const seen = seenStore.useStored();
  const ids = useMemo(() => favorites.map(({ id }) => id), [favorites]);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['watched', ids, near(place)],
    queryFn: ({ signal }) => checkPrices(ids, place, signal),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });

  const rows = useMemo(() => {
    const log = data && findLog(logs, data.where);
    const today = new Map(data?.products.map((one) => [one.id, one]));
    return favorites.map((favorite) => {
      const product = today.get(favorite.id);
      return {
        favorite,
        product,
        change: findChange(favorite, product?.here, log?.prices[favorite.id]),
      };
    });
  }, [data, favorites, logs]);
  const drops = useMemo(
    () =>
      data
        ? findDrops(favorites, data.products, findLog(logs, data.where))
        : [],
    [data, favorites, logs],
  );
  const unseen = drops.filter((drop) => isNew(drop, seen)).length;
  return { rows, drops, unseen, isLoading, refetch };
}

export const markAlertsSeen = (drops: Drop[]) =>
  seenStore.set(tell(seenStore.get(), drops));
