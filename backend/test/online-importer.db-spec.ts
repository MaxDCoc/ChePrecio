import { DataSource } from 'typeorm';
import type { OnlineOffer } from '../src/importers/online/offer';
import { saveOnlineStore } from '../src/importers/online/online-importer';
import { makeRoom, shrinkIndexes } from '../src/importers/shared/speed';
import { createTestDatabase } from './test-database';

const NALDO = { name: 'Naldo', chain: 'Naldo', url: 'https://naldo' };
const FRAVEGA = { name: 'Frávega', chain: 'Frávega', url: 'https://fravega' };

function offer(changes: Partial<OnlineOffer> = {}): OnlineOffer {
  return {
    barcode: '7796885340654',
    storeCode: '10',
    name: 'Lavarropas BGH 6 kg',
    brand: 'BGH',
    modelField: 'BWFE06W24AR',
    path: ['Lavado', 'Lavarropas'],
    imageUrl: 'https://foto',
    url: 'https://link',
    listCents: 1000,
    promo1Cents: null,
    promo1Text: null,
    promo2Cents: null,
    promo2Text: null,
    ...changes,
  };
}

describe('Importador de tiendas online', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  beforeEach(async () => ({ db, destroy } = await createTestDatabase()));
  afterEach(() => destroy());

  const products = () =>
    db.query<Record<string, unknown>[]>(
      `SELECT p.name, p.image_url, p.model, c.name AS category, c.kind
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       ORDER BY p.id`,
    );
  const prices = () =>
    db.query<Record<string, unknown>[]>(
      `SELECT h.name AS chain, s.is_online, r.list_cents::int AS cents, r.url,
         r.valid_from::text AS "from", r.valid_to::text AS "to"
       FROM prices r JOIN store_groups g ON g.id = r.group_id
       JOIN stores s ON s.id = g.store_ids[1]
       JOIN chains h ON h.id = s.chain_id
       ORDER BY r.valid_to NULLS LAST, r.id`,
    );

  it('guarda producto, foto, categoría y precio con su link', async () => {
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-23');
    expect(await products()).toEqual([
      {
        name: 'Lavarropas BGH 6 kg',
        image_url: 'https://foto',
        model: 'BWFE06W24AR',
        category: 'Lavarropas',
        kind: 'durable',
      },
    ]);
    expect(await prices()).toEqual([
      {
        chain: 'Naldo',
        is_online: true,
        cents: 1000,
        url: 'https://link',
        from: '2026-12-23',
        to: null,
      },
    ]);
  });

  it('anota hasta dónde entrega una tienda regional', async () => {
    const area = { lat: -31.4, lng: -64.2, km: 60 };
    const reach = () =>
      db.query('SELECT lat, lng, delivery_km AS km FROM stores');
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-23');
    expect(await reach()).toEqual([{ lat: null, lng: null, km: null }]);
    const regional = { ...NALDO, area };
    await saveOnlineStore(db, regional, [offer()], '2026-12-24');
    expect(await reach()).toEqual([area]);
  });

  it('une el mismo modelo aunque una tienda no dé el código', async () => {
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-23');
    await saveOnlineStore(
      db,
      FRAVEGA,
      [offer({ barcode: null, name: 'LAV.BGH BWFE06W24AR', brand: 'Bgh' })],
      '2026-12-23',
    );
    expect(await products()).toHaveLength(1);
    expect(await prices()).toHaveLength(2);
  });

  it('no une celulares por el modelo: cambia la memoria', async () => {
    const phone = {
      name: 'Celular Samsung Galaxy A16',
      path: ['Celulares'],
      modelField: 'SMA165M',
    };
    await saveOnlineStore(db, NALDO, [offer(phone)], '2026-12-23');
    await saveOnlineStore(
      db,
      FRAVEGA,
      [offer({ ...phone, barcode: null })],
      '2026-12-23',
    );
    expect(await products()).toHaveLength(2);
  });

  it('el tipo de una categoría lo decide la mayoría', async () => {
    const shampoo = (storeCode: string, section: string) =>
      offer({
        storeCode,
        barcode: `77900000000${storeCode}`,
        name: `Shampoo ${storeCode}`,
        path: [section, 'Shampoo'],
        modelField: null,
      });
    await saveOnlineStore(
      db,
      NALDO,
      [
        shampoo('11', 'Decoración'),
        shampoo('28', 'Perfumería'),
        shampoo('35', 'Perfumería'),
      ],
      '2026-12-23',
    );
    const kinds = (await products()).map((product) => product.kind);
    expect(kinds).toEqual(['consumable', 'consumable', 'consumable']);
  });

  it('un soporte no queda como televisor aunque la tienda los mezcle', async () => {
    const tv = (code: number, name: string, path: string[]) =>
      offer({
        storeCode: `${code}`,
        barcode: `${7790000000000 + code}`,
        name,
        path,
        modelField: null,
      });
    const names = ['Smart TV BGH 32', 'Smart TV BGH 43', 'Smart TV BGH 50'];
    await saveOnlineStore(
      db,
      FRAVEGA,
      names.map((name, i) => tv(i, name, ['TV', 'Televisores'])),
      '2026-12-23',
    );
    const mixed = [...names, 'Soporte para TV de 32'];
    await saveOnlineStore(
      db,
      NALDO,
      mixed.map((name, i) => tv(i, name, ['Electro', 'Imagen'])),
      '2026-12-23',
    );
    const categories = (await products()).map((product) => product.category);
    expect(categories).toEqual(['Televisor', 'Televisor', 'Televisor', null]);
  });

  it('descarta un aparato con un precio imposible', async () => {
    const offers = Array.from({ length: 10 }, (_, i) =>
      offer({
        storeCode: `${i}`,
        barcode: null,
        modelField: `MODELO${100 + i}`,
        listCents: 50_000_000,
      }),
    );
    offers[9].listCents = 1_000_000;
    await saveOnlineStore(db, NALDO, offers, '2026-12-23');
    expect(await prices()).toHaveLength(9);
  });

  it('mejora el nombre que había mandado el SEPA', async () => {
    await db.query(`INSERT INTO products (name) VALUES ('LAV BGH X6')`);
    await db.query(
      `INSERT INTO product_codes (code, product_id) VALUES ('7796885340654', 1)`,
    );
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-23');
    await saveOnlineStore(
      db,
      FRAVEGA,
      [offer({ name: 'Otro nombre', imageUrl: 'https://otra' })],
      '2026-12-23',
    );
    expect(await products()).toMatchObject([
      { name: 'Lavarropas BGH 6 kg', image_url: 'https://foto' },
    ]);
  });

  it('la categoría de la tienda reemplaza a la estimada', async () => {
    const codes = ['7790000000019', '7790000000026', '7790000000033'];
    await db.query(
      `INSERT INTO categories (name, kind) VALUES ('Jugos', 'consumable')`,
    );
    await db.query(
      `WITH added AS (
         INSERT INTO products (name, category_id, category_is_estimated)
         SELECT 'YERBA ' || code, 1, true FROM unnest($1::text[]) AS code
         RETURNING id, name)
       INSERT INTO product_codes (code, product_id)
       SELECT substr(name, 7), id FROM added`,
      [[...codes, '7790000000040']],
    );
    await saveOnlineStore(
      db,
      NALDO,
      codes.map((barcode, i) =>
        offer({
          barcode,
          storeCode: `${i}`,
          name: `Yerba ${i}`,
          modelField: null,
          path: ['Almacén', 'Yerbas'],
        }),
      ),
      '2026-12-23',
    );
    const rows = await db.query<Record<string, unknown>[]>(
      `SELECT c.name AS category, p.category_is_estimated AS estimated,
         count(*)::int AS n
       FROM products p JOIN categories c ON c.id = p.category_id
       GROUP BY 1, 2 ORDER BY 1`,
    );
    // Las estimadas tampoco votan: si no, "Yerbas" pasaría a llamarse "Jugos"
    expect(rows).toEqual([
      { category: 'Jugos', estimated: true, n: 1 },
      { category: 'Yerbas', estimated: false, n: 3 },
    ]);
  });

  it('mejora las marcas en mayúsculas, menos las siglas', async () => {
    await saveOnlineStore(
      db,
      NALDO,
      [
        offer({ brand: 'PHILIPS' }),
        offer({
          barcode: null,
          storeCode: '2',
          brand: 'BGH',
          modelField: 'OTRO1234',
        }),
      ],
      '2026-12-23',
    );
    await saveOnlineStore(
      db,
      FRAVEGA,
      [
        offer({ brand: 'Philips' }),
        offer({
          barcode: null,
          storeCode: '3',
          brand: 'Bgh',
          modelField: 'OTRO5678',
        }),
      ],
      '2026-12-23',
    );
    expect(await db.query('SELECT name FROM brands ORDER BY name')).toEqual([
      { name: 'BGH' },
      { name: 'Philips' },
    ]);
  });

  it('la carne por kilo es la misma en Jumbo, Disco y Vea', async () => {
    for (const chain of ['Jumbo', 'Disco']) {
      await saveOnlineStore(
        db,
        { name: `${chain} online`, chain, url: `https://${chain}` },
        [
          offer({
            barcode: null,
            storeCode: `sku-${chain}`,
            scaleCode: '829974',
            isPerKilo: true,
            name: 'Bondiola De Cerdo Congelada x kg',
            path: ['Carnes', 'Carne de Cerdo'],
          }),
        ],
        '2026-12-29',
      );
    }
    const products = await db.query<unknown[]>(
      `SELECT content_amount::int AS amount, content_unit AS unit,
         (SELECT count(*)::int FROM current_prices c WHERE c.product_id = p.id)
           AS prices
       FROM products p WHERE name LIKE 'Bondiola%'`,
    );
    expect(products).toEqual([{ amount: 1000, unit: 'g', prices: 2 }]);
  });

  it('si está publicado dos veces, vale el más barato', async () => {
    await saveOnlineStore(
      db,
      NALDO,
      [offer({ listCents: 1000 }), offer({ listCents: 900, storeCode: '11' })],
      '2026-12-23',
    );
    expect(await prices()).toMatchObject([{ cents: 900 }]);
  });

  it('un cambio de precio queda en el historial', async () => {
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-23');
    await saveOnlineStore(
      db,
      NALDO,
      [offer({ listCents: 1200 })],
      '2026-12-24',
    );
    expect(await prices()).toMatchObject([
      { cents: 1000, to: '2026-12-23' },
      { cents: 1200, from: '2026-12-24', to: null },
    ]);
  });

  it('hacer lugar borra el historial de más de tres días, no lo vigente', async () => {
    await saveOnlineStore(db, NALDO, [offer()], '2026-12-20');
    await saveOnlineStore(
      db,
      NALDO,
      [offer({ listCents: 1200 })],
      '2026-12-21',
    );
    const unused = `INSERT INTO store_groups (fingerprint, store_ids)
      VALUES (gen_random_uuid(), '{999}')`;
    await db.query(unused);
    await makeRoom(db, '2026-12-23');
    expect(await prices()).toHaveLength(2);
    await makeRoom(db, '2026-12-24');
    expect(await prices()).toMatchObject([{ cents: 1200, to: null }]);
    expect(await db.query('SELECT 1 FROM store_groups')).toHaveLength(1);
  });

  it('achica los índices con huecos y borra los que quedaron a medias', async () => {
    const indexes = () =>
      db.query<{ name: string; size: number }[]>(
        `SELECT indexrelid::regclass::text AS name,
           pg_relation_size(indexrelid)::int AS size
         FROM pg_index WHERE indrelid = 'store_groups'::regclass ORDER BY 1`,
      );
    const names = (await indexes()).map(({ name }) => name);
    await db.query(
      `INSERT INTO store_groups (fingerprint, store_ids)
       SELECT gen_random_uuid(), ARRAY[n] FROM generate_series(1, 5000) n`,
    );
    await db.query('CREATE INDEX store_groups_pkey_ccnew ON store_groups (id)');
    await makeRoom(db, '2026-12-23');
    const before = await indexes();

    await shrinkIndexes(db);
    const after = await indexes();
    expect(after.map(({ name }) => name)).toEqual(names);
    for (const { name, size } of after) {
      expect(size).toBeLessThan(
        before.find((index) => index.name === name)?.size ?? 0,
      );
    }
  });
});
