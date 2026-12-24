import type { BasketShop } from '@/api/types';
import {
  basketKey,
  type BasketItem,
  changeQuantity,
  countItems,
  missingIn,
  splitBasket,
} from '../basket';

const item = (id: string, quantity = 1): BasketItem => ({
  id,
  quantity,
  name: `Producto ${id}`,
  imageUrl: null,
});
const shop = (chain: string, prices: Record<string, number>): BasketShop => ({
  chainId: chain.length,
  chain,
  isOnline: false,
  address: null,
  locality: null,
  lat: null,
  lng: null,
  km: 1,
  cents: 0,
  prices,
});

describe('la lista', () => {
  it('se pide con las cantidades', () => {
    const items = [item('12', 2), item('34')];
    expect(basketKey(items)).toBe('12:2,34:1');
    expect(countItems(items)).toBe(3);
  });

  it('en cero, el producto sale de la lista', () => {
    const items = [item('1'), item('2', 99)];
    expect(changeQuantity(items, '1', 1)[0].quantity).toBe(2);
    expect(changeQuantity(items, '1', -1).map(({ id }) => id)).toEqual(['2']);
    expect(changeQuantity(items, '2', 1)[1].quantity).toBe(99);
  });

  it('reparte cada cosa donde sale menos', () => {
    const items = [item('1', 2), item('2'), item('3'), item('4')];
    const dia = shop('Día', { 1: 100, 2: 500 });
    const vea = shop('Vea', { 1: 150, 2: 400, 3: 50 });
    const { cents, visits } = splitBasket([dia, vea], items);
    // El 4 no lo vende nadie: no se cuenta
    expect(cents).toBe(2 * 100 + 400 + 50);
    expect(
      visits.map((visit) => [
        visit.shop.chain,
        visit.cents,
        visit.items.map(({ id }) => id),
      ]),
    ).toEqual([
      ['Día', 200, ['1']],
      ['Vea', 450, ['2', '3']],
    ]);
    expect(missingIn(dia, items).map(({ id }) => id)).toEqual(['3', '4']);
  });
});
