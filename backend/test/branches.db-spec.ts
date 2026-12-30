import { DataSource } from 'typeorm';
import { fetchBranchStock } from '../src/importers/branches/branch-stock';
import { checkBranches } from '../src/importers/branches/branches-importer';
import { importSepa } from '../src/importers/sepa/sepa-importer';
import { type FakeChain, price, sepaZip } from './sepa-fixture';
import { createTestDatabase } from './test-database';

const JUMBO = {
  name: 'Jumbo',
  chains: ['Jumbo'],
  host: 'jumbo',
  channel: 32,
  seller: /^jumboj(\d{4})/,
};
const EN_LAS_DOS = '7790070012050';
const EN_UNA = '4005808257584';
const EN_NINGUNA = '7506306241183';
const FUERA_DE_LA_WEB = '7796885340654';
// La cadena los manda sin el 0 de adelante
const SIN_CERO_EN_UNA = '70942122863';
const SIN_CERO_EN_NINGUNA = '80432400432';

const day = (updated: string): FakeChain => ({
  comercio: 9,
  banderas: [[3, 'Jumbo']],
  updated,
  // La 5231 no vende por la web
  stores: [
    [3, '5202', '-34.5', '-58.5'],
    [3, '5206', '-34.6', '-58.4'],
    [3, '5231', '-34.6', '-58.4'],
  ],
  prices: [
    ...['5202', '5206', '5231'].flatMap((store) =>
      [EN_LAS_DOS, EN_UNA, EN_NINGUNA, FUERA_DE_LA_WEB].map((code) =>
        price(`3|${store}`, code, '1000.00', { name: code }),
      ),
    ),
    ...[SIN_CERO_EN_UNA, SIN_CERO_EN_NINGUNA].map((code) =>
      price('3|5202', code, '500.00', { name: code }),
    ),
    price('3|5202', '0000000001052', '300.00', { ean: 0, name: 'PAN' }),
  ],
});

describe('Qué hay de verdad en cada sucursal', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  // El stock de la web: vendedor → productos
  let stock: Record<string, string[]>;
  let isDown: boolean;
  const cleanups: (() => Promise<void>)[] = [];

  const reply = (address: string, body: string | undefined): unknown => {
    const url = decodeURIComponent(address);
    if (url.includes('/regions')) {
      const sellers = isDown ? [] : Object.keys(stock);
      return [{ sellers: sellers.map((id) => ({ id })) }];
    }
    if (url.includes('/products/search')) {
      return [EN_LAS_DOS, EN_UNA, EN_NINGUNA, SIN_CERO_EN_UNA]
        .filter((code) => url.includes(code))
        .map((code) => ({
          items: [{ itemId: `sku-${code}`, ean: code.padStart(13, '0') }],
        }));
    }
    const { items } = JSON.parse(body ?? '{}') as {
      items: { id: string; seller: string }[];
    };
    return {
      items: items.map(({ id, seller }) => ({
        id,
        availability: stock[seller].includes(id.replace('sku-', ''))
          ? 'available'
          : 'withoutStock',
      })),
    };
  };

  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase());
    isDown = false;
    stock = {
      jumboj5202martinez: [EN_LAS_DOS, EN_UNA, SIN_CERO_EN_UNA],
      jumboj5206palermo: [EN_LAS_DOS],
    };
    jest
      .spyOn(global, 'fetch')
      .mockImplementation((url, init) =>
        Promise.resolve(
          new Response(
            JSON.stringify(
              reply(url as string, init?.body as string | undefined),
            ),
          ),
        ),
      );
    await load('2026-12-22');
  });
  afterEach(async () => {
    jest.restoreAllMocks();
    await destroy();
  });
  afterAll(() => Promise.all(cleanups.map((remove) => remove())));

  const load = async (date: string) => {
    const { path, remove } = await sepaZip(date, [day(date)]);
    cleanups.push(remove);
    await importSepa(db, path);
  };
  // En qué sucursales figura cada producto
  const places = async () => {
    const rows = await db.query<{ name: string; stores: number[] }[]>(`
      SELECT p.name, array_agg(s.sepa_sucursal ORDER BY s.sepa_sucursal) AS stores
      FROM prices r JOIN products p ON p.id = r.product_id
      JOIN store_groups g ON g.id = r.group_id
      JOIN stores s ON s.id = ANY (g.store_ids)
      WHERE r.valid_to IS NULL GROUP BY p.name`);
    return Object.fromEntries(rows.map(({ name, stores }) => [name, stores]));
  };
  const EVERYWHERE = [5202, 5206, 5231];
  const REAL = {
    [EN_LAS_DOS]: EVERYWHERE,
    // La que no vende por la web queda si alguna otra lo tiene
    [EN_UNA]: [5202, 5231],
    [SIN_CERO_EN_UNA]: [5202],
    // Sin código de barras no se puede preguntar
    PAN: [5202],
  };

  it('saca los precios de donde la web dice que no hay', async () => {
    expect(Object.keys(await places())).toHaveLength(7);
    await checkBranches(db, JUMBO);
    expect(await places()).toEqual(REAL);
  });

  it('la carga del día siguiente no los vuelve a traer', async () => {
    await checkBranches(db, JUMBO);
    await load('2026-12-23');
    expect(await places()).toEqual(REAL);
  });

  it('si vuelve a haber, vuelve el precio', async () => {
    await checkBranches(db, JUMBO);
    stock.jumboj5206palermo.push(EN_NINGUNA);
    await checkBranches(db, JUMBO);
    await load('2026-12-23');
    expect(await places()).toEqual({ ...REAL, [EN_NINGUNA]: [5206, 5231] });
  });

  it('si la web no contesta, no toca nada', async () => {
    const before = await places();
    isDown = true;
    await expect(checkBranches(db, JUMBO)).rejects.toThrow('sucursales');
    expect(await places()).toEqual(before);
  });

  it('lo que ya se vende online no se revisa', async () => {
    await db.query(`
      WITH store AS (
        INSERT INTO stores (chain_id, name, is_online)
        SELECT id, 'Jumbo online', true FROM chains RETURNING id
      ), one AS (
        INSERT INTO store_groups (fingerprint, store_ids)
        SELECT gen_random_uuid(), ARRAY[id] FROM store RETURNING id
      )
      INSERT INTO prices (source_id, product_id, group_id, list_cents, valid_from)
      SELECT s.id, p.id, one.id, 1000, '2026-12-22'
      FROM one, sources s, products p WHERE p.name = '${EN_NINGUNA}'`);
    await checkBranches(db, JUMBO);
    expect((await places())[EN_NINGUNA]).toEqual(
      expect.arrayContaining(EVERYWHERE),
    );
  });

  it('una web puede atender a varias cadenas', async () => {
    await db.query("INSERT INTO chains (name) VALUES ('Jumbo Express')");
    await db.query(`
      UPDATE stores SET chain_id = (
        SELECT id FROM chains WHERE name = 'Jumbo Express')
      WHERE sepa_sucursal = 5206`);
    // Se parten los grupos: cada uno es de una sola cadena
    await db.query(`
      WITH one AS (
        INSERT INTO store_groups (fingerprint, store_ids)
        SELECT gen_random_uuid(), ARRAY[id] FROM stores
        WHERE sepa_sucursal = 5206 RETURNING id, store_ids
      ), moved AS (
        INSERT INTO prices (source_id, product_id, group_id, list_cents, valid_from)
        SELECT p.source_id, p.product_id, one.id, p.list_cents, p.valid_from
        FROM prices p JOIN store_groups g ON g.id = p.group_id, one
        WHERE g.store_ids @> one.store_ids
      )
      UPDATE store_groups g SET store_ids = array_remove(g.store_ids, one.store_ids[1])
      FROM one WHERE g.store_ids @> one.store_ids`);
    await checkBranches(db, {
      ...JUMBO,
      chains: ['Jumbo', 'Jumbo Express'],
      seller: (branch) =>
        Object.keys(stock).find((id) => id.includes(String(branch))),
    });
    expect(await places()).toEqual(REAL);
    const rows = await db.query<{ name: string }[]>(
      `SELECT DISTINCT c.name FROM branch_shortages b
       JOIN chains c ON c.id = b.chain_id ORDER BY 1`,
    );
    expect(rows.map(({ name }) => name)).toEqual(['Jumbo', 'Jumbo Express']);
  });

  it('no toca una cadena que no tiene sucursales en la web', async () => {
    await db.query("INSERT INTO chains (name) VALUES ('Jumbo Express')");
    await db.query(`
      WITH moved AS (
        UPDATE stores SET chain_id = (
          SELECT id FROM chains WHERE name = 'Jumbo Express')
        WHERE sepa_sucursal = 5231 RETURNING id
      ), one AS (
        INSERT INTO store_groups (fingerprint, store_ids)
        SELECT gen_random_uuid(), ARRAY[id] FROM moved RETURNING id, store_ids
      ), copied AS (
        INSERT INTO prices (source_id, product_id, group_id, list_cents, valid_from)
        SELECT p.source_id, p.product_id, one.id, p.list_cents, p.valid_from
        FROM prices p JOIN store_groups g ON g.id = p.group_id, one
        WHERE g.store_ids @> one.store_ids
      )
      UPDATE store_groups g
      SET store_ids = array_remove(g.store_ids, one.store_ids[1])
      FROM one WHERE g.store_ids @> one.store_ids`);
    await checkBranches(db, { ...JUMBO, chains: ['Jumbo', 'Jumbo Express'] });
    const rows = await db.query<{ code: string }[]>(
      `SELECT pc.code FROM current_prices p
       JOIN store_groups g ON g.id = p.group_id
       JOIN stores s ON s.id = ANY (g.store_ids)
       JOIN product_codes pc ON pc.product_id = p.product_id
       WHERE s.sepa_sucursal = 5231 ORDER BY 1`,
    );
    expect(rows.map(({ code }) => code)).toEqual(
      [EN_LAS_DOS, EN_UNA, EN_NINGUNA, FUERA_DE_LA_WEB].sort(),
    );
  });

  it('un vendedor apagado no cuenta como sucursal sin nada', async () => {
    const codes = Array.from({ length: 60 }, (_, i) => String(10000000 + i));
    stock = { jumboj5202martinez: codes, jumboj5206palermo: [] };
    jest.spyOn(global, 'fetch').mockImplementation((url, init) => {
      const address = decodeURIComponent(url as string);
      const body = address.includes('/products/search')
        ? codes
            .filter((code) => address.includes(code))
            .map((code) => ({ items: [{ itemId: `sku-${code}`, ean: code }] }))
        : reply(address, init?.body as string | undefined);
      return Promise.resolve(new Response(JSON.stringify(body)));
    });
    const { branches } = await fetchBranchStock(
      JUMBO,
      new Map(codes.map((code) => [code, new Set([5202, 5206])])),
    );
    expect([...branches]).toEqual([5202]);
  });
});
