import { get } from '@/api/client';
import { near } from '@/api/queries';
import type { ListedProduct } from '@/api/types';
import { favoritesStore } from '@/hooks/useFavorites';
import { createStored } from '@/hooks/useStored';
import {
  findDrops,
  findLog,
  keepTold,
  type PriceLog,
  recordPrices,
  type Told,
  type Where,
} from '@/lib/alerts';
import type { Place } from '@/lib/place';

export const logsStore = createStored<PriceLog[]>('price-logs', []);
// Los avisos que ya se vieron en la app, y los que ya mandó el teléfono
export const seenStore = createStored<Told>('seen-alerts', {});
export const sentStore = createStored<Told>('sent-alerts', {});

export interface Watched {
  where: Where;
  products: ListedProduct[];
}

export const dropsOf = ({ where, products }: Watched) =>
  findDrops(favoritesStore.get(), products, findLog(logsStore.get(), where));

// Pide los precios de hoy de los favoritos y anota los que cambiaron
export async function checkPrices(
  ids: string[],
  place: Place,
  signal?: AbortSignal,
): Promise<Watched> {
  const where = near(place);
  const products = await get<ListedProduct[]>(
    '/products/list',
    { ids: ids.join(','), ...where },
    signal,
  );
  await Promise.all([logsStore.ready, seenStore.ready, sentStore.ready]);
  const today = new Date().toISOString().slice(0, 10);
  logsStore.set(recordPrices(logsStore.get(), where, products, ids, today));
  const watched = { where, products };
  const drops = dropsOf(watched);
  seenStore.set(keepTold(seenStore.get(), drops));
  sentStore.set(keepTold(sentStore.get(), drops));
  return watched;
}
