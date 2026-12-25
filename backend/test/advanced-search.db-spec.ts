// test/advanced-search.db-spec.ts
import type { DataSource } from 'typeorm';
import type {
  AdvancedSearchDto,
  BranchesDto,
} from '../src/catalog/catalog.dto';
import { CatalogService } from '../src/catalog/catalog.service';
import { LiveLookup } from '../src/catalog/live-lookup';
import { createTestDatabase } from './test-database';

const HERE = { lat: -34.6, lng: -58.4 };

describe('Búsqueda avanzada', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  let catalog: CatalogService;

  const find = (options: Partial<AdvancedSearchDto>) =>
    catalog.search({ km: 5, sort: 'relevant', page: 1, ...options });
  const names = async (options: Partial<AdvancedSearchDto>) =>
    (await find(options)).items.map((product) => product.name);

  beforeAll(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO sources (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES (1, 'SEPA', 'prices');
      INSERT INTO categories (id, name, kind, department)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Leche', 'consumable', 'frescos'),
        (2, 'Alfajores', 'consumable', 'almacen'),
        (3, 'Lavarropas', 'durable', 'electro');
      INSERT INTO brands (id, key, name) OVERRIDING SYSTEM VALUE VALUES
        (1, 'sancor', 'Sancor'), (2, 'tregar', 'Tregar'), (3, 'drean', 'Drean');
      INSERT INTO chains (id, name) OVERRIDING SYSTEM VALUE VALUES
        (1, 'Vea'), (2, 'Coto'), (3, 'Día');
      INSERT INTO stores (id, chain_id, name, address, locality, province,
          is_online, lat, lng) OVERRIDING SYSTEM VALUE VALUES
        (1, 1, 'Vea Centro', 'AV ROJAS 243', 'CAPITAL FEDERAL', 'AR-C',
          false, -34.601, -58.401),
        (2, 2, 'Coto Digital', NULL, NULL, NULL, true, NULL, NULL),
        (3, 3, '12 - NUEVA CÓRDOBA', 'Avenida Colón 88', 'Córdoba', 'AR-X',
          false, -31.4, -64.2),
        (4, 1, 'Sin dirección', NULL, NULL, NULL, false, NULL, NULL);
      INSERT INTO store_groups (id, fingerprint, store_ids)
        OVERRIDING SYSTEM VALUE VALUES (1, gen_random_uuid(), '{1}'),
        (2, gen_random_uuid(), '{2}'), (3, gen_random_uuid(), '{3}');
      INSERT INTO products
        (id, name, brand_id, category_id, content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Leche Sancor 1 l', 1, 1, 1000, 'ml'),
        (2, 'Leche Tregar 500 ml', 2, 1, 500, 'ml'),
        (3, 'Alfajor de dulce de leche 50 g', NULL, 2, 50, 'g'),
        (4, 'Lavarropas Drean', 3, 3, NULL, NULL),
        (5, 'Leche que solo hay en Córdoba', NULL, 1, 1000, 'ml');
      INSERT INTO prices (product_id, group_id, source_id, list_cents,
          promo1_cents, promo1_text, valid_from) VALUES
        (1, 1, 1, 200000, NULL, NULL, '2026-12-23'),
        (1, 2, 1, 220000, 110000, '2do al 50%', '2026-12-23'),
        (2, 1, 1, 120000, NULL, NULL, '2026-12-23'),
        (2, 2, 1, 150000, 90000, 'Oferta', '2026-12-23'),
        (3, 1, 1, 50000, 45000, 'Oferta', '2026-12-23'),
        (4, 2, 1, 80000000, NULL, NULL, '2026-12-23'),
        (5, 3, 1, 100000, NULL, NULL, '2026-12-23');
      INSERT INTO product_summaries (product_id, places, cents, usual_cents)
        VALUES (1, 10, 200000, 210000), (2, 9, 90000, 150000),
        (3, 20, 50000, 50000), (4, 4, 80000000, 80000000),
        (5, 3, 100000, 100000);`);
    catalog = new CatalogService(db, new LiveLookup(db));
  });
  afterAll(() => destroy());

  it('trae el precio más bajo de los lugares elegidos', async () => {
    const { total, items } = await find({ ...HERE, search: 'leche' });
    expect(total).toBe(3);
    expect(items[0]).toMatchObject({
      name: 'Leche Sancor 1 l',
      cents: 200000,
      chain: 'Vea',
      isOnline: false,
      km: 0.1,
      // Es más barato que en otros lados, pero la tienda no lo rebajó
      percent: 0,
      wasCents: null,
      offer: { text: '2do al 50%', cents: 110000, chain: 'Coto' },
    });
    expect(items[1]).toMatchObject({
      name: 'Leche Tregar 500 ml',
      cents: 90000,
      chain: 'Coto',
      km: null,
      percent: 40,
      wasCents: 150000,
    });
  });

  it('sin ubicación, solo online', async () => {
    const { items } = await find({ search: 'leche' });
    expect(items.map(({ chain }) => chain)).toEqual(['Coto', 'Coto']);
  });

  it.each([
    ['más vendidos', 'sold', [3, 1, 2]],
    // La leche 1 tiene un "2do al 50%", que pide llevar dos
    ['mayor descuento', 'discount', [2, 3, 1]],
    ['menor descuento', 'lessDiscount', [3, 2, 1]],
    ['más barato', 'cheap', [3, 2, 1]],
    ['más caro', 'expensive', [1, 2, 3]],
    ['de la A a la Z', 'name', [3, 1, 2]],
    // Lo que se busca se mide en litros: el alfajor, después
    ['por kilo o litro', 'unit', [2, 1, 3]],
  ] as const)('ordena por %s', async (_, sort, expected) => {
    const { items } = await find({ ...HERE, search: 'leche', sort });
    expect(items.map(({ id }) => Number(id))).toEqual(expected);
  });

  it('filtra por rubro, categoría, marca y local', async () => {
    const leches = ['Leche Sancor 1 l', 'Leche Tregar 500 ml'];
    expect(await names({ ...HERE, department: 'frescos' })).toEqual(leches);
    expect(await names({ ...HERE, categories: '1' })).toEqual(leches);
    expect(await names({ ...HERE, brands: '2,3' })).toEqual([
      'Leche Tregar 500 ml',
      'Lavarropas Drean',
    ]);
    expect(await names({ ...HERE, search: 'leche', chains: '2' })).toEqual(
      leches,
    );
    expect(await names({ ...HERE, where: 'online' })).not.toContain(
      'Alfajor de dulce de leche 50 g',
    );
  });

  it('busca en una sucursal, aunque quede lejos', async () => {
    const { items } = await find({ ...HERE, search: 'leche', stores: '3' });
    expect(items).toMatchObject([
      { name: 'Leche que solo hay en Córdoba', chain: 'Día', isOnline: false },
    ]);
    expect(items[0].km).toBeGreaterThan(600);
    // La sucursal manda sobre la cadena
    expect(
      await names({ ...HERE, search: 'leche', stores: '3', chains: '1' }),
    ).toEqual(['Leche que solo hay en Córdoba']);
    // Sin ubicación también se puede, y no se inventa la distancia
    expect((await find({ search: 'leche', stores: '3' })).items[0].km).toBe(
      null,
    );
  });

  it('encuentra las sucursales de cerca, o por la dirección', async () => {
    const ids = async (options: Partial<BranchesDto>) =>
      (await catalog.findBranches({ km: 5, ...options })).map(({ id }) => id);
    expect(await catalog.findBranches({ ...HERE, km: 5 })).toEqual([
      {
        id: 1,
        chain: 'Vea',
        address: 'AV ROJAS 243',
        locality: 'CAPITAL FEDERAL',
        km: 0.1,
      },
    ]);
    expect(await ids({ ...HERE, chains: '3' })).toEqual([]);
    expect(await ids({ ...HERE, search: 'avenida colon, cordoba' })).toEqual([
      3,
    ]);
    expect(await ids({ search: 'vea caba' })).toEqual([1]);
    expect(await ids({ search: 'Rojas 24%' })).toEqual([1]);
    expect(await ids({ search: 'av.' })).toEqual([]);
    expect(await ids({ ids: '3,1' })).toEqual([3, 1]);
    // Sin saber desde dónde se mira, hace falta una cadena
    expect(await ids({})).toEqual([]);
    expect(await ids({ chains: '1' })).toEqual([1]);
  });

  it('filtra por precio y por lo que está rebajado', async () => {
    expect(await names({ ...HERE, max: 60000 })).toEqual([
      'Alfajor de dulce de leche 50 g',
    ]);
    expect(await names({ ...HERE, min: 1000000 })).toEqual([
      'Lavarropas Drean',
    ]);
    expect(await names({ ...HERE, offers: 'yes' })).toEqual([
      'Alfajor de dulce de leche 50 g',
      'Leche Sancor 1 l',
      'Leche Tregar 500 ml',
    ]);
  });

  it('de a páginas, sin perder el total', async () => {
    const page = await find({ ...HERE, page: 2 });
    expect(page).toMatchObject({ total: 4, isPartial: false, items: [] });
  });

  it('entiende lo mal escrito, y lo que no existe no trae cualquier cosa', async () => {
    expect((await names({ ...HERE, search: 'lavaropas dren' }))[0]).toBe(
      'Lavarropas Drean',
    );
    expect(await find({ search: 'xyzxyzxyz' })).toMatchObject({ total: 0 });
  });

  it('ofrece con qué seguir filtrando', async () => {
    const options = await catalog.findSearchOptions({ km: 5, search: 'leche' });
    expect(options.departments).toEqual(['frescos', 'almacen']);
    expect(options.categories.map(({ name }) => name)).toEqual([
      'Leche',
      'Alfajores',
    ]);
    // La marca elegida no esconde a las otras, pero sí a los otros rubros
    const chosen = await catalog.findSearchOptions({
      km: 5,
      search: 'leche',
      brands: '2',
    });
    expect(chosen.brands.map(({ name }) => name)).toEqual(['Tregar', 'Sancor']);
    expect(chosen.departments).toEqual(['frescos']);
  });
});
