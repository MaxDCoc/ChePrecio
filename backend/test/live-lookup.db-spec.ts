// test/live-lookup.db-spec.ts
import { DataSource } from 'typeorm';
import { LiveLookup } from '../src/catalog/live-lookup';
import { createTestDatabase } from './test-database';

const CODE = '7506306241183';

const answer = (url: string) => {
  if (!url.includes('farmacity')) return [];
  return [
    {
      productName: 'Antitranspirante Dove Original 150 ml',
      brand: 'Dove',
      categories: ['/Cuidado Personal/Desodorantes/'],
      link: 'https://farmacity/dove',
      items: [
        {
          itemId: '1',
          ean: CODE,
          images: [{ imageUrl: 'https://foto' }],
          sellers: [
            {
              commertialOffer: {
                Price: 3990,
                ListPrice: 3990,
                AvailableQuantity: 1,
              },
            },
          ],
        },
      ],
    },
  ];
};

describe('Búsqueda de un código en las tiendas', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  let lookup: LiveLookup;
  let fetchMock: jest.SpyInstance;

  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase());
    lookup = new LiveLookup(db);
    fetchMock = jest
      .spyOn(global, 'fetch')
      .mockImplementation((url) =>
        Promise.resolve(new Response(JSON.stringify(answer(url as string)))),
      );
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await destroy();
  });

  it('guarda el producto con su precio para la próxima vez', async () => {
    expect(await lookup.find(CODE)).toBe(true);
    expect(
      await db.query(
        `SELECT p.name, s.places, s.cents::int, h.name AS chain
         FROM product_codes c JOIN products p ON p.id = c.product_id
         JOIN product_summaries s ON s.product_id = p.id
         JOIN prices r ON r.product_id = p.id
         JOIN store_groups g ON g.id = r.group_id
         JOIN stores t ON t.id = g.store_ids[1]
         JOIN chains h ON h.id = t.chain_id
         WHERE c.code = $1`,
        [CODE],
      ),
    ).toEqual([
      {
        name: 'Antitranspirante Dove Original 150 ml',
        places: 1,
        cents: 399_000,
        chain: 'Farmacity',
      },
    ]);
  });

  it('dos personas a la vez no lo cargan dos veces', async () => {
    const other = new LiveLookup(db);
    await Promise.all([lookup.find(CODE), lookup.find(CODE), other.find(CODE)]);
    const [{ products, prices }] = await db.query<
      { products: number; prices: number }[]
    >(`SELECT (SELECT count(*)::int FROM products) AS products,
         (SELECT count(*)::int FROM prices) AS prices`);
    expect({ products, prices }).toEqual({ products: 1, prices: 1 });
  });

  it('si nadie lo tiene, no vuelve a preguntar enseguida', async () => {
    expect(await lookup.find('7790895000997')).toBe(false);
    const asked = fetchMock.mock.calls.length;
    expect(asked).toBeGreaterThan(5);
    expect(await lookup.find('7790895000997')).toBe(false);
    expect(fetchMock.mock.calls.length).toBe(asked);
  });

  it('no molesta a las tiendas con un código inventado', async () => {
    expect(await lookup.find('7506306241184')).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
