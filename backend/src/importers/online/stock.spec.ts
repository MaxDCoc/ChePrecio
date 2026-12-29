import { dropSoldOut } from './stock';
import type { VtexProduct } from './vtex';

const product = (id: string, ...sellers: string[]): VtexProduct => ({
  productName: id,
  categories: ['/Televisores/'],
  link: '',
  items: [
    {
      itemId: id,
      sellers: sellers.map((sellerId) => ({
        sellerId,
        commertialOffer: { Price: 500, ListPrice: 500, AvailableQuantity: 10 },
      })),
    },
  ],
});

interface Cart {
  items: { id: string; seller: string }[];
}

describe('dropSoldOut', () => {
  let carts: Cart[];
  // Qué contesta la tienda para cada carrito
  const answer = (reply: (cart: Cart) => unknown) =>
    jest.spyOn(global, 'fetch').mockImplementation((_, init) => {
      const cart = JSON.parse(init?.body as string) as Cart;
      carts.push(cart);
      const body = reply(cart) as { error?: unknown };
      return Promise.resolve(
        new Response(JSON.stringify(body), { status: body.error ? 500 : 200 }),
      );
    });
  const left = (products: VtexProduct[]) =>
    products.map(({ items: [item] }) =>
      [item.itemId, ...item.sellers.map((one) => one.sellerId)].join(' '),
    );
  const say = (cart: Cart, soldOut: string[] = []) => ({
    items: cart.items.map(({ id }) => ({
      id,
      availability: soldOut.includes(id) ? 'withoutStock' : 'available',
    })),
  });

  beforeEach(() => (carts = []));
  afterEach(() => jest.restoreAllMocks());

  it('saca al vendedor que no lo tiene y deja a los demás', async () => {
    answer((cart) => say(cart, cart.items[0].seller === 'otro' ? ['a'] : []));
    const products = [product('a', 'otro', '1'), product('b', 'otro')];
    expect(left(await dropSoldOut('tienda', products))).toEqual([
      'a 1',
      'b otro',
    ]);
    expect(carts).toHaveLength(2);
  });

  it('un vendedor que no contesta no vende nada', async () => {
    answer((cart) =>
      cart.items[0].seller === 'caido'
        ? { error: { code: 'ORD015.4' } }
        : say(cart),
    );
    const products = [product('a', 'caido'), product('b', '1')];
    expect(left(await dropSoldOut('tienda', products, 1000))).toEqual([
      'a',
      'b 1',
    ]);
  });

  it('a un vendedor lento le vuelve a preguntar de a poco', async () => {
    answer((cart) =>
      cart.items.length > 10
        ? { error: { code: 'ORD015.4' } }
        : say(cart, ['7']),
    );
    const products = Array.from({ length: 25 }, (_, n) => product(`${n}`, 'x'));
    const result = left(await dropSoldOut('tienda', products, 1000));
    expect(result.filter((line) => line.endsWith(' x'))).toHaveLength(24);
    expect(carts.map((cart) => cart.items.length)).toEqual([25, 10, 10, 5]);
  });

  it('si no contesta la tienda misma, avisa en vez de borrar todo', async () => {
    answer(() => ({ error: { code: 'ORD015.4' } }));
    await expect(
      dropSoldOut('tienda', [product('a', '1')], 1000),
    ).rejects.toThrow('no informa su stock');
  });

  it('un producto con problemas no voltea a los demás', async () => {
    answer((cart) =>
      cart.items.some(({ id }) => id === 'b')
        ? { error: { code: 'CHK00364' } }
        : say(cart),
    );
    const products = ['a', 'b', 'c'].map((id) => product(id, '1'));
    expect(left(await dropSoldOut('tienda', products))).toEqual([
      'a 1',
      'b',
      'c 1',
    ]);
  });
});
