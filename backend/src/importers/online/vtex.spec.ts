// src/importers/online/vtex.spec.ts
import { fetchCatalog, fetchOneCode } from './vtex';

const product = (id: string, ean = '') => ({
  productName: `Producto ${id}`,
  categories: ['/Almacén/'],
  link: '',
  items: [
    {
      itemId: id,
      ean,
      sellers: [
        {
          commertialOffer: { Price: 500, ListPrice: 500, AvailableQuantity: 1 },
        },
      ],
    },
  ],
});

const TREE = [
  {
    id: 1,
    name: 'Almacén',
    children: [
      { id: 11, name: 'Arroz', children: [] },
      { id: 12, name: 'Fideos', children: [] },
    ],
  },
  { id: 2, name: 'Limpieza', children: [] },
  { id: 3, name: 'Muebles', children: [] },
];
// Cuántos productos dice la tienda que hay en cada sección
const TOTALS: Record<string, number> = {
  '/1/': 3000,
  '/1/11/': 60,
  '/1/12/': 1,
  '/2/': 1,
  '/3/': 1,
};

describe('fetchCatalog', () => {
  let asked: string[];
  beforeEach(() => {
    asked = [];
    jest.spyOn(global, 'fetch').mockImplementation((input) => {
      const url = input as string;
      if (url.includes('category/tree')) {
        return Promise.resolve(new Response(JSON.stringify(TREE)));
      }
      asked.push(url);
      const branch = /C:([\d/]+)/.exec(url)?.[1] ?? '';
      const from = /_from=(\d+)/.exec(url)?.[1] ?? '';
      const page = [product(`${branch}${from}`)];
      return Promise.resolve(
        new Response(JSON.stringify(page), {
          headers: { resources: `${from}-49/${TOTALS[branch]}` },
        }),
      );
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('entra en las secciones demasiado grandes y pide todas las páginas', async () => {
    const offers = await fetchCatalog('tienda');
    expect(offers.map((offer) => offer.storeCode).sort()).toEqual([
      '/1/0',
      '/1/11/0',
      '/1/11/50',
      '/1/12/0',
      '/2/0',
      '/3/0',
    ]);
  });

  it('puede pedir solo algunas secciones y solo lo que tiene stock', async () => {
    await fetchCatalog('tienda', { sections: /limpieza/i, onlyInStock: true });
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('fq=C:/2/&fq=isAvailablePerSalesChannel_1:1&');
  });
});

describe('fetchOneCode', () => {
  afterEach(() => jest.restoreAllMocks());

  it('descarta lo que no tiene ese código', async () => {
    const page = [product('1', '7790895000997'), product('2', '7506306241183')];
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(page)));
    const offers = await fetchOneCode('tienda', '7506306241183', 1000);
    expect(offers.map((offer) => offer.storeCode)).toEqual(['2']);
  });
});
