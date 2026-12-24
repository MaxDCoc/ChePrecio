import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { promotionsQuery, shopsQuery } from '@/api/queries';
import type { ShopBrand } from '@/api/types';
import { promosInZone, sortByMine } from '@/lib/promos';
import { useMyPayments } from './usePayments';
import { usePlace } from './usePlace';

// Los locales: los que la persona tiene cerca o le entregan, y los demás. Sin
// una ubicación elegida, van todos juntos.
export function useShops() {
  const place = usePlace();
  const { data, error, refetch } = useQuery(shopsQuery(place));
  const hasPlace = place.point !== null;
  const [here, away] = useMemo(() => {
    const isHere = (shop: ShopBrand) =>
      !hasPlace || shop.nearby > 0 || shop.isOnline;
    return [data?.filter(isHere), data?.filter((shop) => !isHere(shop)) ?? []];
  }, [data, hasPlace]);
  return { data, here, away, error, refetch };
}

// Las promos de hoy en los locales de la zona, primero las de lo que tiene
export function useTodayPromos() {
  const mine = useMyPayments();
  const shops = useShops();
  const promos = useQuery(promotionsQuery());
  const data = useMemo(
    () =>
      promos.data &&
      shops.here &&
      sortByMine(promosInZone(promos.data, shops.here), mine),
    [promos.data, shops.here, mine],
  );
  return {
    data,
    error: promos.error ?? shops.error,
    refetch: () => Promise.all([promos.refetch(), shops.refetch()]),
  };
}
