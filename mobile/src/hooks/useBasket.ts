import type { ProductResult } from '@/api/types';
import {
  type BasketItem,
  changeQuantity,
  countItems,
  MAX_ITEMS,
} from '@/lib/basket';
import { createStored } from './useStored';

const stored = createStored<BasketItem[]>('basket', []);

export const useBasket = stored.useStored;
export const useBasketCount = () => countItems(stored.useStored());
export const useQuantity = (id: string) =>
  stored.useStored().find((item) => item.id === id)?.quantity ?? 0;

export const clearBasket = () => stored.set([]);

export function addToBasket(
  product: Pick<ProductResult, 'id' | 'name' | 'imageUrl'>,
  change = 1,
) {
  const items = stored.get();
  if (items.some((item) => item.id === product.id)) {
    stored.set(changeQuantity(items, product.id, change));
  } else if (change > 0 && items.length < MAX_ITEMS) {
    const { id, name, imageUrl } = product;
    stored.set([...items, { id, name, imageUrl, quantity: change }]);
  }
}
