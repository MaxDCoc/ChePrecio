import type { BasketShop } from '@/api/types';

export interface BasketItem {
  id: string;
  name: string;
  imageUrl: string | null;
  quantity: number;
}

export const MAX_ITEMS = 60;
export const MAX_QUANTITY = 99;

// "12:2,34:1", como lo pide el servidor
export const basketKey = (items: BasketItem[]) =>
  items.map(({ id, quantity }) => `${id}:${quantity}`).join(',');

export const countItems = (items: BasketItem[]) =>
  items.reduce((total, item) => total + item.quantity, 0);

export function changeQuantity(
  items: BasketItem[],
  id: string,
  change: number,
): BasketItem[] {
  return items.flatMap((item) => {
    if (item.id !== id) return [item];
    const quantity = Math.min(MAX_QUANTITY, item.quantity + change);
    return quantity > 0 ? [{ ...item, quantity }] : [];
  });
}

export const missingIn = (shop: BasketShop, items: BasketItem[]) =>
  items.filter((item) => shop.prices[item.id] === undefined);

export interface SplitShop {
  shop: BasketShop;
  items: BasketItem[];
  cents: number;
}

// Comprar cada cosa donde sale menos: cuánto se paga y en qué lugares
export function splitBasket(shops: BasketShop[], items: BasketItem[]) {
  const visits = new Map<BasketShop, SplitShop>();
  let cents = 0;
  for (const item of items) {
    let best: BasketShop | undefined;
    for (const shop of shops) {
      const price = shop.prices[item.id];
      if (price === undefined) continue;
      if (!best || price < best.prices[item.id]) best = shop;
    }
    if (!best) continue;
    const cost = best.prices[item.id] * item.quantity;
    const visit = visits.get(best) ?? { shop: best, items: [], cents: 0 };
    visit.items.push(item);
    visit.cents += cost;
    visits.set(best, visit);
    cents += cost;
  }
  return { cents, visits: [...visits.values()] };
}
