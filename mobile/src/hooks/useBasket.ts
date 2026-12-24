import type { ProductResult } from '@/api/types';
import {
  type BasketItem,
  changeQuantity,
  countItems,
  MAX_ITEMS,
} from '@/lib/basket';
import { createStored } from './useStored';

export const basketStore = createStored<BasketItem[]>('basket', []);

export const useBasket = basketStore.useStored;
export const useBasketCount = () => countItems(basketStore.useStored());
export const useQuantity = (id: string) =>
  basketStore.useStored().find((item) => item.id === id)?.quantity ?? 0;

export const clearBasket = () => basketStore.set([]);

export function addToBasket(
  product: Pick<ProductResult, 'id' | 'name' | 'imageUrl'>,
  change = 1,
) {
  const items = basketStore.get();
  if (items.some((item) => item.id === product.id)) {
    basketStore.set(changeQuantity(items, product.id, change));
  } else if (change > 0 && items.length < MAX_ITEMS) {
    const { id, name, imageUrl } = product;
    basketStore.set([...items, { id, name, imageUrl, quantity: change }]);
  }
}
