// src/importers/online/stock.ts
import { inParallel, postForAnswer } from '../shared/http';
import type { VtexProduct } from './vtex';

// Hay tiendas que muestran en su catálogo cosas que ya no se pueden comprar.
// La verdad sale de armar un carrito de prueba, que no compra ni reserva nada.
// No sirve en Farmacity: ahí lo que hay depende de la sucursal que se elija, y
// el carrito dice que no hay cosas que sí venden.

interface CartAnswer {
  items?: { id: string; availability: string }[];
  error?: { code: string };
}

const BATCH = 50;
// Con el carrito lleno, a un vendedor lento a veces no le alcanza el tiempo
const SMALL_BATCH = 10;
const PAUSE_MS = 2000;
const AT_ONCE = 3;
// El vendedor no le contesta a la tienda, o tarda demasiado
const SELLER_DOWN = /^ORD015/;
// La tienda misma, y no otro que vende ahí
const THE_STORE = '1';

const keyOf = (id: string, seller: string) => `${id}/${seller}`;

// Los mismos productos, sin los vendedores que no lo tienen.
// Con un tiempo límite pregunta una sola vez: hay alguien esperando.
export async function dropSoldOut(
  host: string,
  products: VtexProduct[],
  timeout?: number,
): Promise<VtexProduct[]> {
  // De a un vendedor por carrito: si uno no contesta, falla el carrito entero
  const bySeller = new Map<string, Set<string>>();
  for (const item of products.flatMap((product) => product.items)) {
    for (const { sellerId, commertialOffer } of item.sellers) {
      if (commertialOffer.AvailableQuantity <= 0) continue;
      const ids = bySeller.get(sellerId) ?? new Set();
      bySeller.set(sellerId, ids.add(item.itemId));
    }
  }
  const carts = [...bySeller].flatMap(([seller, ids]) =>
    split([...ids], BATCH).map((batch) => ({ seller, ids: batch })),
  );

  const available = new Set<string>();
  await inParallel(carts, AT_ONCE, async ({ seller, ids }) => {
    for (const id of await findAvailable(host, seller, ids, timeout)) {
      available.add(keyOf(id, seller));
    }
  });
  return products.map((product) => ({
    ...product,
    items: product.items.map((item) => ({
      ...item,
      sellers: item.sellers.filter(({ sellerId }) =>
        available.has(keyOf(item.itemId, sellerId)),
      ),
    })),
  }));
}

async function findAvailable(
  host: string,
  seller: string,
  ids: string[],
  timeout?: number,
): Promise<string[]> {
  const { items, error } = await askCart(host, seller, ids, timeout);
  if (items) return items;
  if (SELLER_DOWN.test(error ?? '')) {
    return findSlowly(host, seller, ids, timeout);
  }
  if (ids.length === 1) return [];
  // Un solo producto con problemas voltea a los demás: se los separa
  const found: string[] = [];
  for (const half of split(ids, Math.ceil(ids.length / 2))) {
    found.push(...(await findAvailable(host, seller, half, timeout)));
  }
  return found;
}

// El vendedor no contestó: se le vuelve a preguntar, de a pocos productos.
// Si tampoco contesta el primer carrito, hoy no se le puede comprar nada.
async function findSlowly(
  host: string,
  seller: string,
  ids: string[],
  timeout?: number,
): Promise<string[]> {
  const found: string[] = [];
  for (const [index, some] of split(ids, SMALL_BATCH).entries()) {
    if (!timeout) await new Promise((done) => setTimeout(done, PAUSE_MS));
    const { items, error } = await askCart(host, seller, some, timeout);
    if (items) found.push(...items);
    else if (!SELLER_DOWN.test(error ?? '')) {
      found.push(...(await findAvailable(host, seller, some, timeout)));
    } else if (index === 0) {
      // Sin la tienda no hay nada que guardar: mejor quedarse con lo de ayer
      if (seller === THE_STORE) throw new Error(`${host} no informa su stock`);
      return [];
    }
  }
  return found;
}

// Los que se pueden comprar, o por qué no se pudo saber
async function askCart(
  host: string,
  seller: string,
  ids: string[],
  timeout?: number,
): Promise<{ items?: string[]; error?: string }> {
  const { items, error } = await postForAnswer<CartAnswer>(
    `https://${host}/api/checkout/pub/orderForms/simulation`,
    { items: ids.map((id) => ({ id, seller, quantity: 1 })), country: 'ARG' },
    timeout,
  );
  return {
    items: items
      ?.filter((item) => item.availability === 'available')
      .map((item) => item.id),
    error: error?.code,
  };
}

function split<T>(list: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let start = 0; start < list.length; start += size) {
    parts.push(list.slice(start, start + size));
  }
  return parts;
}
