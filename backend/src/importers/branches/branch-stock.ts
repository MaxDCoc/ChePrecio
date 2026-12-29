// src/importers/branches/branch-stock.ts
import { fetchText, inParallel, postForAnswer } from '../shared/http';
import { normalizeCode } from '../shared/product-code';

// Jumbo, Disco y Vea informan al SEPA el precio de cosas que ya no venden. En
// sus webs cada sucursal es un vendedor aparte: con un carrito de prueba, que
// no compra ni reserva nada, dicen qué hay en cada una.
export interface BranchWeb {
  chain: string;
  host: string;
  // Cada cadena tiene su canal de venta: con otro, el carrito sale vacío
  channel: number;
  // Cómo se llaman sus vendedores: de ahí sale el número de sucursal del SEPA
  seller: RegExp;
}

export const BRANCH_WEBS: BranchWeb[] = [
  {
    chain: 'Jumbo',
    host: 'www.jumbo.com.ar',
    channel: 32,
    seller: /^jumboargentinaj(5\d{3}|\d{3})/,
  },
  {
    chain: 'Disco',
    host: 'www.disco.com.ar',
    channel: 33,
    seller: /^jumboargentinad(\d{3})/,
  },
  {
    chain: 'Vea',
    host: 'www.vea.com.ar',
    channel: 34,
    seller: /^jumboargentinav(\d{3})/,
  },
];

export type Stock = 'yes' | 'no' | 'unknown';

export interface BranchStock {
  // Las sucursales que venden por la web, con su número del SEPA
  branches: Set<number>;
  // Si hay un producto en una de esas sucursales
  find(code: string, branch: number): Stock;
}

const CODES_AT_ONCE = 25;
const CART = 250;
const AT_ONCE = 4;
// El vendedor no contesta: no sirve insistir con menos productos
const SELLER_DOWN = /^ORD015/;
// Con esta cantidad de productos, que no haya ninguno es una falla de la web
const ENOUGH = 50;

export async function fetchBranchStock(
  web: BranchWeb,
  codes: string[],
): Promise<BranchStock> {
  const sellers = await fetchSellers(web);
  if (sellers.size === 0) {
    throw new Error(`${web.host} no dice qué sucursales tiene`);
  }
  const skus = await findSkus(web.host, codes);
  const ids = [...new Set([...skus.values()].flat())];

  const carts = [...sellers].flatMap(([branch, seller]) =>
    split(ids, CART).map((batch) => ({ branch, seller, batch })),
  );
  const answers = new Map<string, Stock>();
  await inParallel(carts, AT_ONCE, async ({ branch, seller, batch }) => {
    const found = await askCart(web, seller, batch);
    for (const [id, stock] of found) answers.set(`${branch}/${id}`, stock);
  });
  const isEmpty = ![...answers.values()].includes('yes');
  if (codes.length >= ENOUGH && isEmpty) {
    throw new Error(`${web.host} no informa su stock`);
  }

  return {
    branches: new Set(sellers.keys()),
    find: (code, branch) => {
      const found = (skus.get(code) ?? []).map((id) =>
        answers.get(`${branch}/${id}`),
      );
      if (found.includes('yes')) return 'yes';
      return found.includes('unknown') ? 'unknown' : 'no';
    },
  };
}

// Número de sucursal → vendedor. Con cualquier código postal salen todas.
async function fetchSellers({
  host,
  channel,
  seller,
}: BranchWeb): Promise<Map<number, string>> {
  const text = await fetchText(
    `https://${host}/api/checkout/pub/regions` +
      `?country=ARG&postalCode=1425&sc=${channel}`,
  );
  const regions = JSON.parse(text ?? '[]') as { sellers: { id: string }[] }[];
  const found = new Map<number, string>();
  for (const { id } of regions.flatMap((region) => region.sellers)) {
    const match = seller.exec(id);
    if (match) found.set(Number(match[1]), id);
  }
  return found;
}

// Cómo llama la web a cada código de barras. Los que no están, no los vende.
async function findSkus(
  host: string,
  codes: string[],
): Promise<Map<string, string[]>> {
  const skus = new Map<string, string[]>();
  await inParallel(split(codes, CODES_AT_ONCE), AT_ONCE, async (batch) => {
    // Algunos códigos cortos están guardados con más ceros adelante
    const filters = batch
      .flatMap((code) => [
        ...new Set([code.padStart(8, '0'), code.padStart(13, '0')]),
      ])
      .map((code) => `fq=alternateIds_Ean:${code}`);
    const text = await fetchText(
      `https://${host}/api/catalog_system/pub/products/search` +
        `?${filters.join('&')}&_from=0&_to=49`,
    );
    const products = JSON.parse(text ?? '[]') as {
      items: { itemId: string; ean?: string }[];
    }[];
    for (const { itemId, ean } of products.flatMap(({ items }) => items)) {
      const code = normalizeCode(ean ?? '');
      if (code) skus.set(code, [...(skus.get(code) ?? []), itemId]);
    }
  });
  return skus;
}

async function askCart(
  web: BranchWeb,
  seller: string,
  ids: string[],
): Promise<[string, Stock][]> {
  const { items, error } = await postForAnswer<{
    items?: { id: string; availability: string }[];
    error?: { code: string };
  }>(
    `https://${web.host}/api/checkout/pub/orderForms/simulation?sc=${web.channel}`,
    { items: ids.map((id) => ({ id, seller, quantity: 1 })), country: 'ARG' },
  );
  if (items) {
    const available = new Set(
      items
        .filter(({ availability }) => availability === 'available')
        .map(({ id }) => id),
    );
    return ids.map((id) => [id, available.has(id) ? 'yes' : 'no']);
  }
  if (ids.length === 1 || SELLER_DOWN.test(error?.code ?? '')) {
    return ids.map((id) => [id, 'unknown']);
  }
  // Un solo producto con problemas voltea a los demás: se los separa
  const found: [string, Stock][] = [];
  for (const half of split(ids, Math.ceil(ids.length / 2))) {
    found.push(...(await askCart(web, seller, half)));
  }
  return found;
}

function split<T>(list: T[], size: number): T[][] {
  const parts: T[][] = [];
  for (let start = 0; start < list.length; start += size) {
    parts.push(list.slice(start, start + size));
  }
  return parts;
}
