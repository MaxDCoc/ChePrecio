// src/importers/branches/branch-stock.ts
import { fetchText, inParallel, postForAnswer } from '../shared/http';
import { normalizeCode } from '../shared/product-code';
import { MASONLINE_CODES } from './masonline-codes';

// Las cadenas informan al SEPA el precio de cosas que ya no venden. En sus webs
// cada sucursal es un vendedor aparte: con un carrito de prueba, que no compra
// ni reserva nada, dicen qué hay en cada una.
export interface BranchWeb {
  name: string;
  // Las cadenas que venden por esa web
  chains: string[];
  host: string;
  // Cada cadena tiene su canal de venta: con otro, el carrito sale vacío
  channel: number;
  // Cómo se llama el vendedor de cada sucursal. Con un patrón, la lista sale de
  // la web; con una función, del número de sucursal del SEPA.
  seller: RegExp | ((branch: number) => string | undefined);
}

export const BRANCH_WEBS: BranchWeb[] = [
  {
    name: 'Jumbo',
    chains: ['Jumbo'],
    host: 'www.jumbo.com.ar',
    channel: 32,
    seller: /^jumboargentinaj(5\d{3}|\d{3})/,
  },
  {
    name: 'Disco',
    chains: ['Disco'],
    host: 'www.disco.com.ar',
    channel: 33,
    seller: /^jumboargentinad(\d{3})/,
  },
  {
    name: 'Vea',
    chains: ['Vea'],
    host: 'www.vea.com.ar',
    channel: 34,
    seller: /^jumboargentinav(\d{3})/,
  },
  {
    name: 'Carrefour',
    chains: [
      'Carrefour Hipermercado',
      'Carrefour Market',
      'Carrefour Express',
      'Carrefour Maxi',
    ],
    host: 'www.carrefour.com.ar',
    channel: 1,
    seller: (branch) => `carrefourar${String(branch).padStart(4, '0')}`,
  },
  {
    name: 'Changomas',
    chains: ['Changomas', 'SuperChangomas', 'HiperChangomas'],
    host: 'www.masonline.com.ar',
    channel: 1,
    seller: (branch) => {
      const code = MASONLINE_CODES.get(branch);
      return code && `masonlineprod${code}`;
    },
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
// Hay vendedores apagados, que dicen que no hay nada. Las sucursales chicas, en
// cambio, algo de la muestra tienen: 6 de 250 en la que menos.
const SAMPLE = 250;
const IS_ON = 0.01;

// `places` dice en qué sucursales informa el SEPA cada código: a cada una se le
// pregunta solo por lo suyo
export async function fetchBranchStock(
  web: BranchWeb,
  places: Map<string, Set<number>>,
): Promise<BranchStock> {
  const ours = [...new Set([...places.values()].flatMap((set) => [...set]))];
  const sellers =
    web.seller instanceof RegExp
      ? await fetchSellers(web, web.seller)
      : nameSellers(web.seller, ours);
  if (sellers.size === 0) {
    throw new Error(`${web.host} no dice qué sucursales tiene`);
  }
  // Primero lo que está en más sucursales: es lo que mejor muestra cuáles andan
  const codes = [...places.keys()].sort(
    (a, b) => (places.get(b)?.size ?? 0) - (places.get(a)?.size ?? 0),
  );
  const skus = await findSkus(web.host, codes);
  const sample = [
    ...new Set(codes.flatMap((code) => skus.get(code) ?? [])),
  ].slice(0, SAMPLE);

  const answers = new Map<string, Stock>();
  const ask = (carts: { branch: number; ids: string[] }[]) =>
    inParallel(carts, AT_ONCE, async ({ branch, ids }) => {
      const seller = sellers.get(branch) as string;
      for (const [id, stock] of await askCart(web, seller, ids)) {
        answers.set(`${branch}/${id}`, stock);
      }
    });
  await ask([...sellers.keys()].map((branch) => ({ branch, ids: sample })));

  const count = (branch: number) =>
    sample.filter((id) => answers.get(`${branch}/${id}`) !== 'no').length;
  const most = Math.max(...[...sellers.keys()].map(count));
  if (codes.length >= ENOUGH && most === 0) {
    throw new Error(`${web.host} no informa su stock`);
  }
  const branches = [...sellers.keys()].filter(
    (branch) => sample.length < ENOUGH || count(branch) >= most * IS_ON,
  );
  await ask(
    branches.flatMap((branch) => {
      const ids = codes
        .filter((code) => places.get(code)?.has(branch))
        .flatMap((code) => skus.get(code) ?? [])
        .filter((id) => !answers.has(`${branch}/${id}`));
      return split([...new Set(ids)], CART).map((part) => ({
        branch,
        ids: part,
      }));
    }),
  );

  return {
    branches: new Set(branches),
    find: (code, branch) => {
      // Lo que la web no tiene no está en ninguna; lo que no se preguntó, no se sabe
      const found = (skus.get(code) ?? []).map(
        (id) => answers.get(`${branch}/${id}`) ?? 'unknown',
      );
      if (found.includes('yes')) return 'yes';
      return found.includes('unknown') ? 'unknown' : 'no';
    },
  };
}

function nameSellers(
  nameOf: (branch: number) => string | undefined,
  branches: number[],
): Map<number, string> {
  const named = branches.map((branch) => [branch, nameOf(branch)] as const);
  return new Map(named.filter((pair): pair is [number, string] => !!pair[1]));
}

// Número de sucursal → vendedor. Con cualquier código postal salen todas.
async function fetchSellers(
  { host, channel }: BranchWeb,
  seller: RegExp,
): Promise<Map<number, string>> {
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
