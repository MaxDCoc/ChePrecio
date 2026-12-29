// test/schema.db-spec.ts
import { DataSource } from 'typeorm';
import { randomUUID } from 'crypto';
import { createTestDatabase } from './test-database';
import { Price } from '../src/entities';

type Row = Record<string, unknown>;

const TABLES = [
  'app_errors',
  'branch_shortages',
  'brands',
  'categories',
  'chains',
  'deals',
  'durability_scores',
  'failures',
  'import_runs',
  'item_checks',
  'lifespans',
  'owned_items',
  'payment_methods',
  'prices',
  'product_codes',
  'product_summaries',
  'products',
  'promotion_chains',
  'promotion_payment_methods',
  'promotions',
  'scans',
  'sources',
  'store_groups',
  'stores',
  'user_payment_methods',
  'user_settings',
  'users',
];

describe('Esquema de la base', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;

  // Inserta una fila y devuelve su id
  const insert = async (table: string, values: Row): Promise<string> => {
    const keys = Object.keys(values);
    const rows = await db.query<{ id: string }[]>(
      `INSERT INTO ${table} (${keys.join(', ')})
       VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
      Object.values(values),
    );
    return rows[0].id;
  };
  const count = async (table: string): Promise<number> => {
    const rows = await db.query<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM ${table}`,
    );
    return rows[0].n;
  };

  let source: string;
  let category: string;
  let chain: string;
  let otherChain: string;
  let product: string;
  let group: string;

  beforeAll(async () => {
    ({ db, destroy } = await createTestDatabase());
    source = await insert('sources', { name: 'SEPA', kind: 'prices' });
    category = await insert('categories', {
      name: 'lavarropas',
      kind: 'durable',
    });
    chain = await insert('chains', { name: 'Cadena A' });
    otherChain = await insert('chains', { name: 'Cadena B' });
    product = await insert('products', { name: 'Aceite 900 ml' });
    const store = await insert('stores', { chain_id: chain, name: 'Centro' });
    group = await insert('store_groups', {
      fingerprint: randomUUID(),
      store_ids: [store],
    });
  });

  afterAll(async () => {
    await destroy();
  });

  it('crea las 24 tablas con la protección por fila activa', async () => {
    const rows = await db.query<{ tablename: string; rowsecurity: boolean }[]>(
      `SELECT tablename, rowsecurity FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> 'migrations'
       ORDER BY tablename`,
    );
    expect(rows.map((r) => r.tablename)).toEqual(TABLES);
    expect(rows.every((r) => r.rowsecurity)).toBe(true);
  });

  // Los precios de un producto están repartidos por toda la tabla: ir a buscar
  // cada uno hacía tardar segundos la primera búsqueda de una palabra
  it('los precios de un producto se leen sin ir a la tabla', async () => {
    const runner = db.createQueryRunner();
    await runner.query('SET enable_seqscan = off');
    await runner.query('SET enable_bitmapscan = off');
    const plan = (await runner.query(`
      EXPLAIN SELECT group_id, list_cents, final_cents, offer_cents, offer_text
      FROM current_prices WHERE product_id = 1`)) as Row[];
    await runner.query('RESET ALL');
    await runner.release();
    expect(plan[0]['QUERY PLAN']).toContain(
      'Index Only Scan using prices_current',
    );
  });

  it('las entidades y la base coinciden', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  it('un código universal es único; el interno lo es dentro de su cadena', async () => {
    const add = (code: string, chainId: string | null) =>
      insert('product_codes', { code, chain_id: chainId, product_id: product });

    await add('7790001000001', null);
    await expect(add('7790001000001', null)).rejects.toThrow(/duplicate/);

    await add('123', chain);
    await add('123', otherChain);
    await expect(add('123', chain)).rejects.toThrow(/duplicate/);
  });

  it('busca por palabras sueltas, sin importar acentos', async () => {
    await insert('products', { name: 'Leche Descremada La Serenísima 1 L' });
    const rows = await db.query<Row[]>(
      `SELECT name FROM products WHERE search_text(name) LIKE ALL ($1)`,
      [['%serenisima%', '%leche%']],
    );
    expect(rows).toHaveLength(1);
  });

  it('un producto tiene un solo precio vigente por grupo', async () => {
    const add = (cents: number, from: string) =>
      insert('prices', {
        product_id: product,
        group_id: group,
        source_id: source,
        list_cents: cents,
        valid_from: from,
      });

    const old = await add(100_00, '2026-12-20');
    await expect(add(120_00, '2026-12-21')).rejects.toThrow(/duplicate/);

    await db.query(`UPDATE prices SET valid_to = '2026-12-20' WHERE id = $1`, [
      old,
    ]);
    await add(120_00, '2026-12-21');
    expect(await count('prices')).toBe(2);
  });

  it.each([
    ['20% de descuento con cualquier medio de pago', 800, null],
    ['Promo A valida desde el 18/12/2026 hasta 27/12/2026', 800, null],
    ['Precio Promocional Exclusivo DIA en Sucursales Indicadas', 800, null],
    ['Llevando 2 unidades - Vigencia: Desde el 16/12/2026', 1000, 800],
    ['33% de descuento. 3X2 VINOS EN BOTELLA', 1000, 800],
    ['25% de descuento. 2DO AL 50% AQUARIUS', 1000, 800],
    ['1 Pago 20%', 1000, 800],
    [null, 1000, null],
  ])('precio de hoy con la promo "%s"', async (text, final, offer) => {
    const item = await insert('products', { name: 'Con promo' });
    await insert('prices', {
      product_id: item,
      group_id: group,
      source_id: source,
      list_cents: 1000,
      promo1_cents: text && 800,
      promo1_text: text,
      valid_from: '2026-12-22',
    });
    const rows = await db.query<Row[]>(
      `SELECT final_cents::int, offer_cents::int, offer_text
       FROM current_prices WHERE product_id = $1`,
      [item],
    );
    expect(rows).toEqual([
      {
        final_cents: final,
        offer_cents: offer,
        offer_text: offer && text,
      },
    ]);
  });

  it('guarda importes de más de $21 millones y los lee como número', async () => {
    const other = await insert('products', { name: 'Notebook' });
    const id = await insert('prices', {
      product_id: other,
      group_id: group,
      source_id: source,
      list_cents: 50_000_000_00,
      valid_from: '2026-12-21',
    });
    const price = await db.getRepository(Price).findOneByOrFail({ id });
    expect(price.listCents).toBe(5_000_000_000);
  });

  it('una carga diaria termina bien una sola vez, y si falló se reintenta', async () => {
    const run = (status: string) =>
      insert('import_runs', {
        source_id: source,
        chain_id: chain,
        data_date: '2026-12-22',
        status,
      });
    await run('failed');
    await run('failed');
    await run('ok');
    await expect(run('ok')).rejects.toThrow(/duplicate/);
  });

  it('una duración sin marca no se repite para la misma fuente', async () => {
    const add = (years: number) =>
      insert('lifespans', {
        source_id: source,
        category_id: category,
        years,
        study_year: 2021,
      });
    await add(11.8);
    await expect(add(12)).rejects.toThrow(/duplicate/);
  });

  describe('rechaza datos imposibles', () => {
    const promo = (values: Row) =>
      insert('promotions', {
        source_id: source,
        external_id: randomUUID(),
        title: 'Promo',
        percent_off: 20,
        ...values,
      });

    it('precio cero', async () => {
      await expect(
        insert('prices', {
          product_id: product,
          group_id: group,
          source_id: source,
          list_cents: 0,
          valid_from: '2026-12-21',
        }),
      ).rejects.toThrow(/prices_list_cents_check/);
    });

    it('promo sin descuento ni cuotas', async () => {
      await expect(promo({ percent_off: null })).rejects.toThrow(
        /promotions_benefit_check/,
      );
      await promo({ percent_off: null, installments: 6 });
    });

    it('promo que vence antes de empezar', async () => {
      await expect(
        promo({ valid_from: '2026-12-22', valid_to: '2026-12-21' }),
      ).rejects.toThrow(/promotions_dates_check/);
    });

    it('día de la semana que no existe', async () => {
      await expect(promo({ weekdays: [8] })).rejects.toThrow(
        /promotions_weekdays_check/,
      );
    });

    it('categoría estimada sin decir cuál', async () => {
      await expect(
        insert('products', { name: 'X', category_is_estimated: true }),
      ).rejects.toThrow(/products_category_is_estimated_check/);
    });

    it('más arreglos que fallas', async () => {
      await expect(
        insert('failures', {
          source_id: source,
          category_id: category,
          fault: 'bomba',
          cases: 2,
          repaired: 3,
        }),
      ).rejects.toThrow(/failures_repaired_check/);
    });
  });

  it('borrar un usuario borra lo suyo, pero no los productos', async () => {
    const user = randomUUID();
    await insert('users', { id: user });
    const card = await insert('payment_methods', {
      issuer: 'Banco de prueba',
      kind: 'credit',
    });
    await db.query(`INSERT INTO user_payment_methods VALUES ($1, $2)`, [
      user,
      card,
    ]);
    await insert('scans', {
      user_id: user,
      product_id: product,
      entry: 'photo',
    });
    const item = await insert('owned_items', {
      user_id: user,
      category_id: category,
      bought_on: '2026-01-01',
    });
    await insert('item_checks', { item_id: item, status: 'ok' });
    const products = await count('products');

    await db.query(`DELETE FROM users WHERE id = $1`, [user]);

    for (const table of [
      'user_payment_methods',
      'scans',
      'owned_items',
      'item_checks',
    ]) {
      expect(await count(table)).toBe(0);
    }
    expect(await count('products')).toBe(products);
  });
});

describe('Paso desde las tablas viejas', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;

  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase({ migrate: false }));
    await db.query(`
      CREATE TABLE users (id uuid PRIMARY KEY, password_hash text);
      CREATE TABLE products (id uuid PRIMARY KEY);
      CREATE TABLE scans (id uuid PRIMARY KEY,
        user_id uuid REFERENCES users, product_id uuid REFERENCES products);
      CREATE TABLE sepa_prices (id uuid PRIMARY KEY);
      INSERT INTO sepa_prices VALUES (gen_random_uuid());
    `);
  });

  afterEach(async () => {
    await destroy();
  });

  it('reemplaza las tablas viejas y se puede deshacer', async () => {
    await db.runMigrations();
    const old = await db.query<{ t: string | null }[]>(
      `SELECT to_regclass('sepa_prices')::text AS t`,
    );
    expect(old[0].t).toBeNull();

    for (let i = 0; i < db.migrations.length; i++) await db.undoLastMigration();
    const left = await db.query<Row[]>(
      `SELECT tablename FROM pg_tables
       WHERE schemaname = 'public' AND tablename <> 'migrations'`,
    );
    expect(left).toEqual([]);
  });

  it('frena sin borrar nada si hay usuarios reales', async () => {
    await db.query(`INSERT INTO users VALUES (gen_random_uuid(), 'x')`);
    await expect(db.runMigrations()).rejects.toThrow(/users/);
    const rows = await db.query<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM sepa_prices`,
    );
    expect(rows[0].n).toBe(1);
  });
});
