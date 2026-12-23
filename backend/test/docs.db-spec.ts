import { readFileSync } from 'fs';
import { join } from 'path';
import type { DataSource } from 'typeorm';
import { createTestDatabase } from './test-database';

const DOC = join(__dirname, '../../docs/base-de-datos.md');

// Las consultas de la guía, por título
function readQueries(): Map<string, string> {
  const text = readFileSync(DOC, 'utf8').replace(/\r/g, '');
  const blocks = text.matchAll(/^### (.+)\n[^#]*?```sql\n([^`]+)```/gm);
  return new Map([...blocks].map(([, title, sql]) => [title, sql]));
}

type Row = Record<string, unknown>;

const HERE = [-34.6, -58.4];

describe('Consultas de docs/base-de-datos.md', () => {
  const queries = readQueries();
  let db: DataSource;
  let destroy: () => Promise<void>;

  const run = (title: string, params: unknown[]) => {
    const sql = queries.get(title);
    if (!sql) throw new Error(`No está en la guía: ${title}`);
    return db.query<Row[]>(sql, params);
  };

  beforeAll(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO sources (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'SEPA', 'prices'), (2, 'ONU', 'lifespan'), (3, 'PROMPT', 'lifespan');
      INSERT INTO categories (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Yerba', 'consumable'), (2, 'Lavarropas', 'durable');
      INSERT INTO brands (id, key, name)
        OVERRIDING SYSTEM VALUE VALUES (1, 'drean', 'Drean'), (2, 'bgh', 'BGH');
      INSERT INTO chains (id, name)
        OVERRIDING SYSTEM VALUE VALUES (1, 'Vea'), (2, 'Día'), (3, 'Coto');
      INSERT INTO stores (id, chain_id, name, is_online, lat, lng)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 1, 'Vea Centro', false, -34.601, -58.401),
        (2, 2, 'Día Córdoba', false, -31.4, -64.2),
        (3, 3, 'Coto Digital', true, NULL, NULL);
      INSERT INTO store_groups (id, fingerprint, store_ids)
        OVERRIDING SYSTEM VALUE VALUES
        (1, gen_random_uuid(), '{1}'), (2, gen_random_uuid(), '{2}'),
        (3, gen_random_uuid(), '{3}');
      INSERT INTO products
        (id, name, brand_id, category_id, content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Yerba Unión 500 g', NULL, 1, 500, 'g'),
        (2, 'Yerba Amanda 1 kg', NULL, 1, 1000, 'g'),
        (3, 'Lavarropas Drean', 1, 2, NULL, NULL),
        (4, 'Lavarropas BGH', 2, 2, NULL, NULL);
      INSERT INTO products (id, name, category_id, category_is_estimated,
          content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (5, 'YBA SUELTA', 1, true, 1000, 'g'),
        (6, 'YBA PRECIO VIEJO', 1, true, 1000, 'g'),
        (7, 'LAV CANDY', 2, true, NULL, NULL),
        (8, 'LAV PRECIO VIEJO', 2, true, NULL, NULL);
      INSERT INTO product_codes (code, product_id) VALUES ('7790001', 1);
      INSERT INTO prices
        (product_id, group_id, source_id, list_cents, promo1_cents, promo1_text, valid_from)
      VALUES
        (1, 1, 1, 200000, NULL, NULL, '2026-12-23'),
        (1, 2, 1, 150000, NULL, NULL, '2026-12-23'),
        (1, 3, 1, 210000, 190000, '2do al 50%', '2026-12-23'),
        (2, 1, 1, 300000, NULL, NULL, '2026-12-23'),
        (3, 3, 1, 60000000, NULL, NULL, '2026-12-23'),
        (4, 3, 1, 50000000, NULL, NULL, '2026-12-23'),
        (5, 1, 1, 350000, NULL, NULL, '2026-12-23'),
        (6, 1, 1, 40000, NULL, NULL, '2026-12-23'),
        (7, 3, 1, 70000000, NULL, NULL, '2026-12-23'),
        (8, 3, 1, 800000, NULL, NULL, '2026-12-23');
      INSERT INTO lifespans (source_id, category_id, brand_id, years) VALUES
        (2, 2, NULL, 10), (3, 2, 1, 15);
      INSERT INTO durability_scores
        (source_id, category_id, brand_id, model, score, reliability, repairability)
      VALUES (2, 2, 1, 'A', 8, 7, 9), (2, 2, 1, 'B', 7, 6, 8);
      INSERT INTO failures (source_id, category_id, fault, cases, repaired) VALUES
        (2, 2, 'No desagota', 40, 30), (2, 2, 'No enciende', 10, 2);
      INSERT INTO payment_methods (id, issuer, kind)
        OVERRIDING SYSTEM VALUE VALUES (1, 'Banco Nación', 'credit');
      INSERT INTO promotions
        (id, source_id, external_id, title, percent_off, weekdays, valid_from, valid_to)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 1, 'a', 'Miércoles 20%', 20, '{3}', '2026-12-01', '2026-12-31'),
        (2, 1, 'b', 'Jueves 30%', 30, '{4}', '2026-12-01', '2026-12-31'),
        (3, 1, 'c', 'Vencida', 40, '{3}', '2026-11-01', '2026-11-30');
      INSERT INTO promotion_chains VALUES (1, 1), (2, 1), (3, 1);
      INSERT INTO promotion_payment_methods VALUES (1, 1);
    `);
  });
  afterAll(() => destroy());

  it('producto por código de barras', async () => {
    const rows = await run('Producto por código de barras', ['7790001']);
    expect(rows).toMatchObject([{ id: '1', kind: 'consumable' }]);
  });

  it('busca por nombre sin acentos, primero lo más vendido', async () => {
    const rows = await run('Buscar por nombre', [['%yerba%']]);
    expect(rows.map((row) => row.id)).toEqual(['1', '2']);
    expect(
      await run('Buscar por nombre', [['%union%', '%yerba%']]),
    ).toHaveLength(1);
  });

  it('dónde está más barato: cerca y online, no en otra provincia', async () => {
    const rows = await run('¿Dónde está más barato?', [1, ...HERE, 5]);
    expect(rows).toMatchObject([
      { chain: 'Vea', final_cents: '200000', offer_text: null },
      {
        chain: 'Coto',
        final_cents: '210000',
        offer_cents: '190000',
        offer_text: '2do al 50%',
      },
    ]);
  });

  it('cuál conviene por kilo, sin los estimados de precio viejo', async () => {
    const title = '¿Cuál me conviene? Para lo que se consume';
    const rows = await run(title, [1, ...HERE, 5]);
    expect(rows).toMatchObject([
      { id: '2', cents_per_unit: '300000', category_is_estimated: false },
      { id: '5', cents_per_unit: '350000', category_is_estimated: true },
      { id: '1', cents_per_unit: '400000', category_is_estimated: false },
    ]);
  });

  it('cuál conviene por año: el más caro puede salir mejor', async () => {
    const title = '¿Cuál me conviene? Para lo que dura';
    expect(await run(title, [2])).toMatchObject([
      {
        id: '3',
        years: '15.0',
        is_brand_data: true,
        sources: 'PROMPT',
        durability_score: '7.5',
      },
      {
        id: '4',
        years: '10.0',
        is_brand_data: false,
        sources: 'ONU',
        durability_score: null,
      },
      { id: '7', category_is_estimated: true },
    ]);
  });

  it('promos de hoy: respeta el día y el vencimiento', async () => {
    const title = 'Promos de hoy en una cadena';
    const rows = await run(title, [1, '2026-12-23']);
    expect(rows).toMatchObject([
      { title: 'Miércoles 20%', issuers: ['Banco Nación'] },
    ]);
  });

  it('cuánto se arregla', async () => {
    expect(await run('Cuánto se arregla', [2])).toMatchObject([
      { fault: 'No desagota', repaired_percent: '75' },
      { fault: 'No enciende', repaired_percent: '20' },
    ]);
  });

  it('todas las consultas de la guía están probadas', () => {
    expect(queries.size).toBe(7);
  });
});
