// test/search.db-spec.ts
import type { DataSource } from 'typeorm';
import { CatalogService } from '../src/catalog/catalog.service';
import { LiveLookup } from '../src/catalog/live-lookup';
import { createTestDatabase } from './test-database';

const DOVE = 'Antitranspirante en aerosol Dove original 150 cc';

describe('Buscador', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  let catalog: CatalogService;
  let findLive: jest.SpyInstance;

  beforeAll(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO brands (id, key, name) OVERRIDING SYSTEM VALUE VALUES
        (1, 'dove', 'Dove'), (2, 'taragui', 'Taragüi');
      INSERT INTO products (id, name, brand_id) OVERRIDING SYSTEM VALUE VALUES
        (1, '${DOVE}', 1), (2, 'Desodorante Rexona 90 g', NULL),
        (3, 'Crema dental Colgate 90 g', NULL), (4, 'Galletitas Oreo 118 g', NULL),
        (5, 'Smart TV Samsung 50"', NULL), (6, 'Yerba mate 1 kg', 2),
        (7, 'Leche La Serenísima 1 l', NULL), (8, 'Maquinita Gillette x2', NULL),
        (9, 'Gaseosa Coca-Cola 2,25 l', NULL), (10, 'Shampoo Pantene 400 ml', NULL);
      INSERT INTO product_summaries (product_id, places, cents, usual_cents)
        SELECT id, 5, 1000, 1000 FROM products;
      INSERT INTO product_codes (code, product_id) VALUES ('7506306241183', 1);`);
    const live = new LiveLookup(db);
    findLive = jest.spyOn(live, 'find').mockResolvedValue(false);
    catalog = new CatalogService(db, live);
  });
  afterAll(() => destroy());

  const search = async (text: string) =>
    (await catalog.searchProducts(text)).map((product) => product.name);

  it.each([
    ['7506306241183', DOVE],
    ['desodorante dove', DOVE],
    ['antitranspirante DOVE', DOVE],
    ['desodorantes rexona', 'Desodorante Rexona 90 g'],
    ['dentífrico colgate', 'Crema dental Colgate 90 g'],
    ['pasta dental colgate', 'Crema dental Colgate 90 g'],
    ['galletas oreo', 'Galletitas Oreo 118 g'],
    ['televisor samsung', 'Smart TV Samsung 50"'],
    ['yerba taragui', 'Yerba mate 1 kg'],
    ['cocacola', 'Gaseosa Coca-Cola 2,25 l'],
    ['shampu pantene', 'Shampoo Pantene 400 ml'],
    ['maquina de afeitar gillette', 'Maquinita Gillette x2'],
  ])('"%s" encuentra el producto', async (text, expected) => {
    expect(await search(text)).toEqual([expected]);
  });

  it.each([
    ['leche serenisma', 'Leche La Serenísima 1 l'],
    ['shampoo pantenne', 'Shampoo Pantene 400 ml'],
  ])('"%s" se entiende aunque esté mal escrito', async (text, expected) => {
    expect((await search(text))[0]).toBe(expected);
  });

  it('la palabra entera va antes que una que solo empieza igual', async () => {
    await db.query(`
      INSERT INTO products (id, name) OVERRIDING SYSTEM VALUE
        VALUES (11, 'Dover Pets soga');
      INSERT INTO product_summaries (product_id, places, cents, usual_cents)
        VALUES (11, 6, 1000, 1000)`);
    expect(await search('dove')).toEqual([DOVE, 'Dover Pets soga']);
  });

  it('lo que no existe no devuelve cualquier cosa', async () => {
    expect(await search('zzkxwq')).toEqual([]);
  });

  it('un código que no está se busca en las tiendas', async () => {
    findLive.mockClear();
    expect(await search('7790895000997')).toEqual([]);
    expect(findLive).toHaveBeenCalledWith('7790895000997');
  });
});
