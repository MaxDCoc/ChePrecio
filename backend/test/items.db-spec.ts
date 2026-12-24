// test/items.db-spec.ts
import { ItemsService } from '../src/items/items.service';
import type { ItemInput, OwnedItem } from '../src/items/items.types';
import { startTestApp } from './test-app';

const ANA = '11111111-1111-4111-8111-111111111111';
const LEO = '22222222-2222-4222-8222-222222222222';
const person = (n: number) =>
  `33333333-3333-4333-8333-${String(n).padStart(12, '0')}`;
const thisYear = new Date().getFullYear();

describe('Mis cosas', () => {
  let server: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    server = await startTestApp();
    await server.db.query(`
      INSERT INTO categories (id, name, kind) OVERRIDING SYSTEM VALUE VALUES
        (1, 'Lavarropas', 'durable'), (2, 'Yerba', 'consumable');
      INSERT INTO brands (id, key, name) OVERRIDING SYSTEM VALUE VALUES
        (1, 'drean', 'Drean'), (2, 'aurora', 'Aurora'), (3, 'taragui', 'Taragüi');
      INSERT INTO products (id, name, brand_id, category_id, image_url)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Lavarropas Drean 7 kg', 1, 1, 'https://fotos.example/1.jpg'),
        (2, 'Yerba Taragüi 1 kg', 3, 2, NULL);
      INSERT INTO sources (id, name, kind) OVERRIDING SYSTEM VALUE
        VALUES (90, 'Un estudio', 'lifespan');
      INSERT INTO lifespans (source_id, category_id, brand_id, years) VALUES
        (90, 1, NULL, 10), (90, 1, 2, 14);`);
  }, 60_000);
  afterAll(() => server?.stop());

  const list = async (who: string) =>
    (await server.as(who).get('/api/me/items').expect(200)).body as OwnedItem[];
  const add = async (who: string, item: ItemInput, status = 201) =>
    (await server.as(who).post('/api/me/items').send(item).expect(status))
      .body as OwnedItem[];

  it('hace falta ingresar', async () => {
    await server.as().get('/api/me/items').expect(401);
    await server.as().post('/api/me/items').send({ months: 1 }).expect(401);
  });

  it('se carga desde un producto, o diciendo qué era', async () => {
    await add(ANA, { productId: '1', months: 16 });
    const items = await add(ANA, {
      categoryId: 1,
      brandId: 2,
      months: 15 * 12,
      end: { year: thisYear - 3, reason: 'broken' },
    });
    expect(items).toMatchObject([
      {
        category: { id: 1, name: 'Lavarropas' },
        brand: { id: 1, name: 'Drean' },
        product: { id: '1', name: 'Lavarropas Drean 7 kg' },
        imageUrl: 'https://fotos.example/1.jpg',
        months: 16,
        end: null,
        usualYears: 10,
      },
      {
        brand: { id: 2, name: 'Aurora' },
        product: null,
        months: 180,
        end: { year: thisYear - 3, reason: 'broken' },
        // Lo de su marca, si está
        usualYears: 14,
      },
    ]);
    // Cada uno ve lo suyo
    expect(await list(LEO)).toEqual([]);
  });

  it('lo que sigue andando suma tiempo solo', async () => {
    const service = server.app.get(ItemsService);
    const later = `${thisYear + 2}-12-31`;
    const [working, ended] = await service.findMine(ANA, later);
    expect(working.months).toBeGreaterThanOrEqual(16 + 24);
    expect(ended.months).toBe(180);
  });

  it('se corrige y se borra, pero solo lo propio', async () => {
    const [{ id }] = await list(ANA);
    const change = {
      productId: '1',
      months: 20,
      end: { year: thisYear, reason: 'sold' },
    };
    const path = `/api/me/items/${id}`;
    await server.as(LEO).put(path).send(change).expect(404);
    await server.as(LEO).delete(path).expect(404);
    const changed = await server.as(ANA).put(path).send(change).expect(200);
    expect((changed.body as OwnedItem[]).find((one) => one.id === id)).toEqual(
      expect.objectContaining({
        months: 20,
        end: { year: thisYear, reason: 'sold' },
      }),
    );
    await server.as(ANA).delete(path).expect(204);
    expect(await list(ANA)).toHaveLength(1);
  });

  it.each<[string, object]>([
    ['algo que se come', { productId: '2', months: 1 }],
    ['un producto que no existe', { productId: '99', months: 1 }],
    ['una marca que no existe', { categoryId: 1, brandId: 99, months: 1 }],
    ['sin decir qué es', { months: 1 }],
    ['un tiempo imposible', { categoryId: 1, months: 1000 }],
    [
      'un año que no llegó',
      { categoryId: 1, months: 1, end: { year: thisYear + 1, reason: 'sold' } },
    ],
    [
      'un motivo raro',
      { categoryId: 1, months: 1, end: { year: thisYear, reason: 'no sé' } },
    ],
  ])('rechaza %s', async (_, item) => {
    await server.as(LEO).post('/api/me/items').send(item).expect(400);
  });

  it('hay un máximo por persona', async () => {
    await server.db.query(
      `INSERT INTO owned_items (user_id, category_id, bought_on)
       SELECT $1, 1, '2020-01-01' FROM generate_series(1, 99)`,
      [ANA],
    );
    await add(ANA, { categoryId: 1, months: 1 }, 409);
  });

  it('lo que contó la gente aparece recién con cinco personas', async () => {
    const path = '/api/products/1/experience';
    const broken = (years: number): ItemInput => ({
      productId: '1',
      months: years * 12,
      end: { year: 2020, reason: 'broken' },
    });
    await add(person(1), broken(4));
    await add(person(2), broken(6));
    await add(person(3), broken(8));
    await add(person(4), { productId: '1', months: 24 });
    // Una misma persona cuenta una vez
    await add(person(4), { productId: '1', months: 12 });
    // De otra marca
    await add(person(6), { categoryId: 1, brandId: 2, months: 12 });
    const few = await server.as().get(path).expect(200);
    expect(few.body).toMatchObject({ people: 0 });

    await add(person(5), { categoryId: 1, brandId: 1, months: 36 });
    const enough = await server.as().get(path).expect(200);
    expect(enough.body).toEqual({
      people: 5,
      working: 2,
      broken: 3,
      brokenYears: 6,
    });
  });

  it('las marcas para elegir, también las que ya no se venden', async () => {
    const found = await server.as().get('/api/categories/1/brands').expect(200);
    expect(found.body).toEqual([
      { id: 2, name: 'Aurora' },
      { id: 1, name: 'Drean' },
    ]);
  });

  it('al borrar la cuenta se van sus cosas', async () => {
    await server.as(ANA).delete('/api/me').expect(204);
    expect(
      await server.db.query('SELECT 1 FROM owned_items WHERE user_id = $1', [
        ANA,
      ]),
    ).toEqual([]);
  });
});
