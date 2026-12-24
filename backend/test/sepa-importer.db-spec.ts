import { DataSource } from 'typeorm';
import { importSepa } from '../src/importers/sepa/sepa-importer';
import { FakeChain, price, sepaZip } from './sepa-fixture';
import { createTestDatabase } from './test-database';

const YERBA = '7790070012050';
const CAFE = '4005808257584';

// Dos banderas en un mismo archivo, como Carrefour o Jumbo/Disco/Vea
const chain = (updated: string, prices: string[]): FakeChain => ({
  comercio: 9,
  banderas: [
    [1, 'Vea'],
    [3, 'Jumbo'],
  ],
  updated,
  stores: [
    [1, '1', '-38.71', '-62.26'],
    [1, '2', '-38.72', '-62.27'],
    [3, '5', '-34.60', '-58.38'],
  ],
  prices,
});

const DAY_ONE = [
  price('1|1', YERBA, '1000.00'),
  price('1|2', YERBA, '1000.00'),
  price('3|5', YERBA, '1200.00', { promo: ['900.00', 'Llevando 2'] }),
  price('1|1', CAFE, '5000.00', { name: 'CAFE X 270 CC' }),
  price('1|2', CAFE, '5500.00', { name: 'CAFE X 270 CC' }),
  // Código interno: el mismo en las dos banderas
  price('1|1', '0000000001052', '300.00', { ean: 0, name: 'PAN' }),
  price('3|5', '0000000001052', '350.00', { ean: 0, name: 'PAN' }),
  // Precio imposible y sucursal que no figura en la lista
  price('1|1', '0000000009999', '0.01', { ean: 0 }),
  price('1|77', YERBA, '1100.00'),
];

describe('Importador del SEPA', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  const cleanups: (() => Promise<void>)[] = [];

  beforeAll(async () => ({ db, destroy } = await createTestDatabase()));
  afterAll(async () => {
    await destroy();
    await Promise.all(cleanups.map((remove) => remove()));
  });

  const run = async (date: string, chains: FakeChain[]) => {
    const { path, remove } = await sepaZip(date, chains);
    cleanups.push(remove);
    return importSepa(db, path);
  };
  const rows = <T = Record<string, unknown>>(sql: string) => db.query<T[]>(sql);
  // Vuelve a armar un precio por sucursal, como lo publica el SEPA
  const pricesByStore = () =>
    rows(`
      SELECT c.name AS chain, s.sepa_sucursal AS store, p.name AS product,
             pr.list_cents::int AS list, pr.promo1_cents::int AS promo
      FROM prices pr
      JOIN store_groups g ON g.id = pr.group_id
      JOIN stores s ON s.id = ANY (g.store_ids)
      JOIN chains c ON c.id = s.chain_id
      JOIN products p ON p.id = pr.product_id
      WHERE pr.valid_to IS NULL
      ORDER BY p.name, s.sepa_sucursal, c.name`);

  it('guarda cada precio en su sucursal, sin mezclar banderas', async () => {
    const results = await run('2026-12-22', [chain('2026-12-21', DAY_ONE)]);

    expect(results).toMatchObject([
      { chain: 'Vea', status: 'ok', rowsRead: 7, rowsSaved: 6 },
      { chain: 'Jumbo', status: 'ok', rowsRead: 2, rowsSaved: 2 },
    ]);
    expect(await pricesByStore()).toEqual([
      {
        chain: 'Vea',
        store: 1,
        product: 'CAFE X 270 CC',
        list: 500000,
        promo: null,
      },
      {
        chain: 'Vea',
        store: 2,
        product: 'CAFE X 270 CC',
        list: 550000,
        promo: null,
      },
      { chain: 'Vea', store: 1, product: 'PAN', list: 30000, promo: null },
      { chain: 'Jumbo', store: 5, product: 'PAN', list: 35000, promo: null },
      {
        chain: 'Vea',
        store: 1,
        product: 'YERBA 500 GR',
        list: 100000,
        promo: null,
      },
      {
        chain: 'Vea',
        store: 2,
        product: 'YERBA 500 GR',
        list: 100000,
        promo: null,
      },
      {
        chain: 'Jumbo',
        store: 5,
        product: 'YERBA 500 GR',
        list: 120000,
        promo: 90000,
      },
      {
        chain: 'Vea',
        store: 77,
        product: 'YERBA 500 GR',
        list: 110000,
        promo: null,
      },
    ]);
  });

  it('agrupa las sucursales con el mismo precio en una sola fila', async () => {
    const [{ n }] = await rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM prices WHERE list_cents = 100000`,
    );
    expect(n).toBe(1);
  });

  it('un código universal vale para todas; el interno queda por cadena', async () => {
    expect(
      await rows(
        `SELECT code, count(*)::int AS n, count(DISTINCT product_id)::int AS products,
                count(chain_id)::int AS "withChain"
         FROM product_codes GROUP BY code ORDER BY code`,
      ),
    ).toEqual([
      { code: '1052', n: 2, products: 1, withChain: 2 },
      { code: CAFE, n: 1, products: 1, withChain: 0 },
      { code: YERBA, n: 1, products: 1, withChain: 0 },
    ]);
  });

  it('completa marca y contenido del producto', async () => {
    expect(
      await rows(
        `SELECT p.content_amount::int AS amount, p.content_unit AS unit, b.name AS brand
         FROM products p LEFT JOIN brands b ON b.id = p.brand_id
         WHERE p.name LIKE 'CAFE%'`,
      ),
    ).toEqual([{ amount: 270, unit: 'ml', brand: 'MARCA' }]);
  });

  it('usa la fecha que informa la cadena, no la del archivo', async () => {
    expect(
      await rows(
        `SELECT DISTINCT data_date::text AS date, status FROM import_runs`,
      ),
    ).toEqual([{ date: '2026-12-21', status: 'ok' }]);
  });

  it('repetir la carga no cambia nada', async () => {
    const before = await rows('SELECT * FROM prices ORDER BY id');
    const results = await run('2026-12-22', [chain('2026-12-21', DAY_ONE)]);
    expect(results.map((r) => r.status)).toEqual(['skipped', 'skipped']);
    expect(await rows('SELECT * FROM prices ORDER BY id')).toEqual(before);
  });

  it('otro día cierra solo lo que cambió y guarda el historial', async () => {
    const dayTwo = DAY_ONE.map((row) =>
      row.includes('5500.00') ? price('1|2', CAFE, '5900.00') : row,
    ).filter((row) => !row.includes('350.00'));
    await run('2026-12-23', [chain('2026-12-23', dayTwo)]);

    expect(
      await rows(
        `SELECT list_cents::int AS list, valid_from::text AS "from", valid_to::text AS "to"
         FROM prices WHERE valid_to IS NOT NULL OR valid_from > '2026-12-21'
         ORDER BY list_cents`,
      ),
    ).toEqual([
      // Ya no se vende en esa sucursal
      { list: 35000, from: '2026-12-21', to: '2026-12-21' },
      { list: 550000, from: '2026-12-21', to: '2026-12-21' },
      { list: 590000, from: '2026-12-23', to: null },
    ]);
  });

  it('si cambia una sucursal, las demás conservan su fila', async () => {
    const day = (updated: string, prices: string[]) => [
      { ...chain(updated, prices), comercio: 60 },
    ];
    const code = '7791120100819';
    await run(
      '2026-12-22',
      day('2026-12-22', [
        price('1|1', code, '1000.00'),
        price('1|2', code, '2000.00'),
        price('3|5', code, '1000.00'),
      ]),
    );
    // Las dos sucursales intercambian sus precios
    await run(
      '2026-12-23',
      day('2026-12-23', [
        price('1|1', code, '2000.00'),
        price('1|2', code, '1000.00'),
        price('3|5', code, '1000.00'),
      ]),
    );
    expect(
      await rows(
        `SELECT s.sepa_sucursal AS store, pr.list_cents::int AS list,
                pr.valid_from::text AS "from", pr.valid_to::text AS "to"
         FROM prices pr JOIN store_groups g ON g.id = pr.group_id
         JOIN stores s ON s.id = ANY (g.store_ids)
         JOIN product_codes c ON c.product_id = pr.product_id
         WHERE c.code = '${code}'
         ORDER BY s.sepa_sucursal, pr.valid_to NULLS LAST`,
      ),
    ).toEqual([
      { store: 1, list: 100000, from: '2026-12-22', to: '2026-12-22' },
      { store: 1, list: 200000, from: '2026-12-22', to: null },
      { store: 2, list: 200000, from: '2026-12-22', to: '2026-12-22' },
      { store: 2, list: 100000, from: '2026-12-22', to: null },
      { store: 5, list: 100000, from: '2026-12-22', to: null },
    ]);
  });

  it('no deja grupos de sucursales sin usar', async () => {
    expect(
      await rows(
        `SELECT id FROM store_groups g
         WHERE NOT EXISTS (SELECT 1 FROM prices p WHERE p.group_id = g.id)`,
      ),
    ).toEqual([]);
  });

  it('no pisa precios nuevos con un archivo anterior', async () => {
    const [result] = await run('2026-12-22', [chain('2026-12-22', [])]);
    expect(result.status).toBe('skipped');
  });

  it('no carga una cadena que dejó de actualizar sus precios', async () => {
    const [result] = await run('2026-12-23', [
      { ...chain('2025-06-11', DAY_ONE), comercio: 47 },
    ]);
    expect(result).toMatchObject({ status: 'skipped' });
    expect(result.detail).toMatch(/2025-06-11/);
  });

  it('si una cadena falla, lo registra y sigue con las demás', async () => {
    const broken = { ...chain('2026-12-24', DAY_ONE), comercio: 50 };
    broken.prices = [price('8|1', YERBA, '1000.00')]; // bandera inexistente
    const results = await run('2026-12-24', [
      broken,
      { ...chain('2026-12-24', DAY_ONE), comercio: 51 },
    ]);
    expect(results.map((r) => r.status)).toEqual([
      'failed',
      'failed',
      'ok',
      'ok',
    ]);
    const [{ n }] = await rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM import_runs WHERE status = 'failed' AND error IS NOT NULL`,
    );
    expect(n).toBe(2);
  });

  it('ignora una bandera que ya no tiene locales', async () => {
    const results = await run('2026-12-24', [
      {
        ...chain('2026-12-24', DAY_ONE),
        comercio: 52,
        banderas: [
          [1, 'Uno'],
          [2, 'Cerrada'],
          [3, 'Tres'],
        ],
      },
    ]);
    expect(results.map((r) => r.chain)).toEqual(['Uno', 'Tres']);
  });

  // Sin esto, el índice tiene que confirmar cada precio en la tabla
  it('deja los precios listos para buscar rápido', async () => {
    const [table] = await rows<{ pages: number; ready: number }>(
      `SELECT relpages AS pages, relallvisible AS ready
       FROM pg_class WHERE oid = 'prices'::regclass`,
    );
    expect(table.pages).toBeGreaterThan(0);
    expect(table.ready).toBe(table.pages);
  });

  it('un archivo sin precios no borra los que ya estaban', async () => {
    const results = await run('2026-12-25', [chain('2026-12-25', [])]);
    expect(results.map((r) => r.status)).toEqual(['failed', 'failed']);
    const [{ n }] = await rows<{ n: number }>(
      `SELECT count(*)::int AS n FROM prices WHERE valid_to IS NULL`,
    );
    expect(n).toBeGreaterThan(0);
  });

  it('guarda tres días de historial', async () => {
    const closed = () =>
      rows<{ until: string }>(
        `SELECT DISTINCT valid_to::text AS until FROM prices
         WHERE valid_to IS NOT NULL ORDER BY 1`,
      );
    await db.query(
      `INSERT INTO prices (product_id, group_id, source_id, list_cents, valid_from, valid_to)
       SELECT product_id, group_id, source_id, 1, '2026-01-01', day::date
       FROM (SELECT * FROM prices LIMIT 1) p, unnest('{2026-12-22,2026-12-23}'::text[]) AS day`,
    );
    await run('2026-12-26', [chain('2026-12-26', DAY_ONE)]);
    const dates = (await closed()).map((row) => row.until);
    expect(dates).toContain('2026-12-23');
    expect(dates).not.toContain('2026-12-22');
  });

  it('guarda su nombre aparte si el producto se muestra con otro', async () => {
    const names = () =>
      rows(`
        SELECT p.name, p.sepa_name
        FROM products p JOIN product_codes k ON k.product_id = p.id
        WHERE k.code = '${YERBA}' AND k.chain_id IS NULL`);
    expect(await names()).toEqual([{ name: 'YERBA 500 GR', sepa_name: null }]);

    await db.query(
      `UPDATE products SET name = 'Yerba Mate 500 g' WHERE name = 'YERBA 500 GR'`,
    );
    await run('2026-12-27', [chain('2026-12-27', DAY_ONE)]);
    expect(await names()).toEqual([
      { name: 'Yerba Mate 500 g', sepa_name: 'YERBA 500 GR' },
    ]);
  });
});
