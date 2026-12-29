// test/catalog.db-spec.ts
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Server } from 'http';
import request from 'supertest';
import type { DataSource } from 'typeorm';
import { CatalogModule } from '../src/catalog/catalog.module';
import { CatalogService } from '../src/catalog/catalog.service';
import type { ShopBrand } from '../src/catalog/catalog.types';
import { refreshDeals } from '../src/importers/shared/deals';
import { refreshSummaries } from '../src/importers/shared/summaries';
import { createTestDatabase } from './test-database';

type Row = Record<string, unknown>;

const HERE = 'lat=-34.6&lng=-58.4&km=5';

describe('Catálogo', () => {
  let app: INestApplication;
  let db: DataSource;
  let destroy: () => Promise<void>;

  // Pide una ruta y devuelve lo que contesta
  const get = async <T = Row>(path: string, status = 200): Promise<T> => {
    const response = await request(app.getHttpServer() as Server)
      .get(encodeURI(path))
      .expect(status);
    return response.body as T;
  };

  beforeAll(async () => {
    let url: string;
    ({ db, url, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO sources (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'SEPA', 'prices'), (2, 'ONU', 'lifespan'), (3, 'PROMPT', 'lifespan'),
        (4, 'Arreglos', 'repairs');
      INSERT INTO categories (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Yerba', 'consumable'), (2, 'Lavarropas', 'durable'),
        (3, 'Medias', 'durable'), (4, 'Notebook', 'durable');
      INSERT INTO brands (id, key, name)
        OVERRIDING SYSTEM VALUE VALUES (1, 'drean', 'Drean'), (2, 'bgh', 'BGH'),
        (3, 'miele', 'Miele');
      INSERT INTO chains (id, name)
        OVERRIDING SYSTEM VALUE VALUES (1, 'Vea'), (2, 'Día'), (3, 'Coto');
      INSERT INTO stores (id, chain_id, name, is_online, lat, lng)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 1, 'Vea Centro', false, -34.601, -58.401),
        (2, 2, 'Día Córdoba', false, -31.4, -64.2),
        (3, 3, 'Coto Digital', true, NULL, NULL),
        (4, 1, 'Vea Lejos', false, -34.62, -58.42);
      INSERT INTO store_groups (id, fingerprint, store_ids)
        OVERRIDING SYSTEM VALUE VALUES
        (1, gen_random_uuid(), '{1,4}'), (2, gen_random_uuid(), '{2}'),
        (3, gen_random_uuid(), '{3}');
      INSERT INTO products
        (id, name, brand_id, category_id, content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 'Yerba Unión 500 g', NULL, 1, 500, 'g'),
        (2, 'Yerba Amanda 1 kg', NULL, 1, 1000, 'g'),
        (3, 'Lavarropas Drean 7 kg', 1, 2, NULL, NULL),
        (4, 'Lavarropas BGH 7,5kg', 2, 2, NULL, NULL),
        (9, 'Alfajor con Yerba', NULL, 1, 50, 'g'),
        (10, 'Lavarropas Drean 5 Kg', 1, 2, NULL, NULL),
        (11, 'Yerba en caja de 20 x 1 kg', NULL, 1, 20000, 'g'),
        (12, 'Medias de algodón', NULL, 3, NULL, NULL),
        (13, 'Yerba que ya nadie vende', NULL, 1, 500, 'g'),
        (14, 'Notebook cara', NULL, 4, NULL, NULL),
        (15, 'Notebook barata', NULL, 4, NULL, NULL);
      INSERT INTO products (id, name, category_id, category_is_estimated,
          content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (5, 'YBA SUELTA', 1, true, 1000, 'g'),
        (6, 'YBA PRECIO VIEJO', 1, true, 1000, 'g'),
        (7, 'LAV CANDY 7KG', 2, true, NULL, NULL),
        (8, 'LAV PRECIO VIEJO 7KG', 2, true, NULL, NULL),
        (16, 'Lavarropas Semi-Automático 7 kg', 2, false, NULL, NULL);
      INSERT INTO product_codes (code, product_id) VALUES ('7790001', 1);
      INSERT INTO prices
        (product_id, group_id, source_id, list_cents, promo1_cents, promo1_text, valid_from)
      VALUES
        (1, 1, 1, 200000, NULL, NULL, '2026-12-23'),
        (1, 2, 1, 150000, NULL, NULL, '2026-12-23'),
        (1, 3, 1, 210000, 190000, '2do al 50%', '2026-12-23'),
        (2, 1, 1, 300000, NULL, NULL, '2026-12-23'),
        (2, 3, 1, 400000, 320000,
          'Socios de Mi Carrefour: 20% de descuento', '2026-12-23'),
        (3, 3, 1, 60000000, NULL, NULL, '2026-12-23'),
        (4, 3, 1, 50000000, NULL, NULL, '2026-12-23'),
        (5, 1, 1, 350000, NULL, NULL, '2026-12-23'),
        (6, 1, 1, 40000, NULL, NULL, '2026-12-23'),
        (7, 3, 1, 70000000, NULL, NULL, '2026-12-23'),
        (8, 3, 1, 800000, NULL, NULL, '2026-12-23'),
        (9, 1, 1, 90000, NULL, NULL, '2026-12-23'),
        (10, 3, 1, 30000000, NULL, NULL, '2026-12-23'),
        (11, 3, 1, 350000, NULL, NULL, '2026-12-23'),
        (12, 3, 1, 500000, NULL, NULL, '2026-12-23'),
        (14, 3, 1, 900000000, NULL, NULL, '2026-12-23'),
        (15, 3, 1, 20000000, NULL, NULL, '2026-12-23'),
        (16, 3, 1, 18000000, NULL, NULL, '2026-12-23');
      INSERT INTO lifespans
        (source_id, category_id, brand_id, years, sample_size)
      VALUES (2, 2, NULL, 30, NULL), (3, 2, 1, 15, 300), (3, 2, 3, 3, 100);
      INSERT INTO durability_scores
        (source_id, category_id, brand_id, model, score, reliability, repairability)
      VALUES (2, 2, 1, 'A', 8, 7, 9), (2, 2, 1, 'B', 7, 6, 8);
      INSERT INTO failures (source_id, category_id, fault, cases, repaired) VALUES
        (2, 2, 'No desagota', 40, 30), (2, 2, 'No enciende', 10, 2);
      INSERT INTO payment_methods (id, issuer, kind)
        OVERRIDING SYSTEM VALUE VALUES (1, 'Banco Nación', 'credit'),
        (2, 'Mi Carrefour', 'club'), (3, 'Cuenta DNI', 'wallet');
      INSERT INTO promotions
        (id, source_id, external_id, title, percent_off, weekdays, valid_from, valid_to)
        OVERRIDING SYSTEM VALUE VALUES
        (1, 1, 'a', 'Miércoles 20%', 20, '{3}', '2026-12-01', '2026-12-31'),
        (2, 1, 'b', 'Jueves 30%', 30, '{4}', '2026-12-01', '2026-12-31'),
        (3, 1, 'c', 'Vencida', 40, '{3}', '2026-11-01', '2026-11-30'),
        (4, 1, 'd', 'La misma, en otra página', 20, '{3}', '2026-12-01', '2026-12-31'),
        (5, 1, 'e', 'Socios 10%', 10, '{3}', '2026-12-01', '2026-12-31'),
        (6, 1, 'f', 'Jubilados 50%', 50, '{3}', '2026-12-01', '2026-12-31');
      UPDATE promotions SET audience = 'jubilados' WHERE id = 6;
      INSERT INTO promotion_chains
        VALUES (1, 1), (2, 1), (3, 1), (4, 1), (5, 1), (6, 1);
      INSERT INTO promotion_payment_methods
        VALUES (1, 1), (4, 1), (5, 2), (3, 3), (6, 1);
    `);
    // Dos aparatos distintos en la misma categoría
    await db.query(`
      INSERT INTO categories (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES (7, 'Calefactor', 'durable');
      INSERT INTO products (id, name, category_id)
        OVERRIDING SYSTEM VALUE VALUES
        (30, 'Calefactor Tiro Balanceado 3000 Kcal', 7),
        (31, 'Caloventor 2000W', 7), (32, 'Panel Eléctrico 1200 w', 7);
      INSERT INTO prices (product_id, group_id, source_id, list_cents, valid_from)
        VALUES (30, 3, 1, 60000000, '2026-12-23'),
        (31, 3, 1, 1350000, '2026-12-23'), (32, 3, 1, 12000000, '2026-12-23');
    `);
    // Lo más barato está en Córdoba
    await db.query(`
      INSERT INTO categories (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES (8, 'Cafetera', 'durable');
      INSERT INTO products (id, name, category_id)
        OVERRIDING SYSTEM VALUE VALUES (40, 'Cafetera Uno', 8),
        (41, 'Cafetera Dos', 8), (42, 'Cafetera Tres', 8);
      INSERT INTO prices (product_id, group_id, source_id, list_cents, valid_from)
        VALUES (40, 3, 1, 10000000, '2026-12-23'),
        (40, 2, 1, 5000000, '2026-12-23'), (41, 3, 1, 8000000, '2026-12-23'),
        (42, 2, 1, 4000000, '2026-12-23');
    `);
    // Las ofertas: cuatro lugares venden todo a $ 10.000, y uno lo rebaja
    await db.query(`
      INSERT INTO categories (id, name, kind)
        OVERRIDING SYSTEM VALUE VALUES
        (5, 'Sartenes', 'durable'), (6, 'Vasos', 'durable');
      INSERT INTO chains (id, name) OVERRIDING SYSTEM VALUE VALUES
        (4, 'Carrefour Market'), (5, 'Carrefour Express');
      INSERT INTO stores (id, chain_id, name, is_online, lat, lng)
        OVERRIDING SYSTEM VALUE
        SELECT 100 + n, 4, 'Market ' || n, false, -34.602, -58.402
        FROM generate_series(1, 25) n;
      INSERT INTO stores (id, chain_id, name, is_online, lat, lng)
        OVERRIDING SYSTEM VALUE
        VALUES (200, 5, 'Express', false, -31.5, -64.3);
      INSERT INTO store_groups (id, fingerprint, store_ids)
        OVERRIDING SYSTEM VALUE
        SELECT 4, gen_random_uuid(), array_agg(100 + n)
        FROM generate_series(1, 25) n;
      INSERT INTO products (id, name, category_id, image_url)
        OVERRIDING SYSTEM VALUE VALUES
        (20, 'Sartén muy rebajada', 5, 'https://fotos.test/20.jpg'),
        (21, 'Sartén menos rebajada', 5, 'https://fotos.test/21.jpg'),
        (22, 'Vaso con un antes inflado', 6, 'https://fotos.test/22.jpg'),
        (23, 'Vaso mal cargado', 6, 'https://fotos.test/23.jpg'),
        (24, 'Vaso con condición', 6, 'https://fotos.test/24.jpg'),
        (25, 'Vaso rebajado en Córdoba', 6, 'https://fotos.test/25.jpg'),
        (26, 'Vaso rebajado sin foto', 6, NULL);
      INSERT INTO prices (product_id, group_id, source_id, list_cents,
          promo1_cents, promo1_text, valid_from)
        SELECT p, g, 1, 1000000, NULL, NULL, '2026-12-23'
        FROM generate_series(20, 26) p, generate_series(1, 4) g
        WHERE g <> CASE p WHEN 25 THEN 2 ELSE 4 END;
      INSERT INTO prices (product_id, group_id, source_id, list_cents,
          promo1_cents, promo1_text, valid_from)
        VALUES
        (20, 4, 1, 1000000, 600000, 'Oferta', '2026-12-23'),
        (21, 4, 1, 1000000, 700000, 'Oferta', '2026-12-23'),
        (22, 4, 1, 3000000, 900000, 'Oferta', '2026-12-23'),
        (23, 4, 1, 1000000, 200000, 'Oferta', '2026-12-23'),
        (24, 4, 1, 1000000, 500000, '2do al 50%', '2026-12-23'),
        (25, 2, 1, 1000000, 500000, 'Oferta', '2026-12-23'),
        (26, 4, 1, 1000000, 500000, 'Oferta', '2026-12-23');
      UPDATE products SET image_url = 'https://fotos.test/1.jpg' WHERE id = 1;
    `);
    await refreshSummaries(db);
    await refreshDeals(db);

    const module = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({ type: 'postgres', url }),
        CatalogModule,
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    await destroy();
  });

  describe('buscar', () => {
    const search = (text: string) =>
      get<Row[]>(`/api/products?search=${text}`).then((rows) =>
        rows.map((row) => row.name),
      );

    it('primero lo que empieza con lo buscado, sin lo que ya no se vende', async () => {
      expect(await search('YERBA')).toEqual([
        'Yerba Unión 500 g',
        'Yerba Amanda 1 kg',
        'Yerba en caja de 20 x 1 kg',
        'Alfajor con Yerba',
      ]);
    });

    it('no le importan los acentos ni el orden de las palabras', async () => {
      expect(await search('union yerbá')).toEqual(['Yerba Unión 500 g']);
    });

    it('% y _ son letras comunes, no comodines', async () => {
      expect(await search('%25%25')).toEqual([]);
      expect(await search('y_rba')).toEqual([]);
    });

    it('cuenta las sucursales y toma el precio más bajo', async () => {
      const [first] = await get<Row[]>('/api/products?search=yerba union');
      expect(first).toMatchObject({ id: '1', places: 4, cents: 150000 });
      // En el medio de 1.500, 2.000 y 2.100
      expect(await get('/api/products/1')).toMatchObject({
        usualCents: 200000,
      });
    });

    // El mismo precio que se ve después, al abrir el producto
    it.each(['', `&${HERE}`])(
      'dice dónde sale menos ahí (%s)',
      async (place) => {
        const found = await get<(Row & { here: Row | null })[]>(
          `/api/products?search=yerba${place}`,
        );
        expect(found.some(({ here }) => here !== null)).toBe(true);
        for (const { id, here } of found) {
          const { offers } = await get<{ offers: Row[] }>(
            `/api/products/${String(id)}/offers?${place.slice(1)}`,
          );
          expect(here?.cents).toBe(offers[0]?.cents);
          expect(here?.chain).toBe(offers[0]?.chain);
        }
      },
    );

    it('rechaza una búsqueda de una letra', () =>
      get('/api/products?search=y', 400));
  });

  describe('producto', () => {
    it('por código de barras, con o sin ceros adelante', async () => {
      for (const code of ['7790001', '0007790001']) {
        expect(await get(`/api/products/barcode/${code}`)).toMatchObject({
          id: '1',
          contentAmount: 500,
          category: { name: 'Yerba', kind: 'consumable', isEstimated: false },
        });
      }
    });

    it('responde aunque ya nadie lo venda', async () => {
      expect(await get('/api/products/13')).toMatchObject({
        places: 0,
        cents: null,
      });
    });

    it('avisa si no existe', async () => {
      await get('/api/products/999', 404);
      await get('/api/products/barcode/1234567', 404);
      await get('/api/products/hola', 400);
    });
  });

  describe('¿dónde está más barato?', () => {
    type Offers = { offers: Row[]; promotions: Row[] };

    it('cerca y online, no en otra provincia', async () => {
      const { offers } = await get<Offers>(`/api/products/1/offers?${HERE}`);
      expect(offers).toMatchObject([
        { chain: 'Vea', cents: 200000, km: 0.1, offerText: null },
        { chain: 'Coto', cents: 210000, km: null, offerCents: 190000 },
      ]);
    });

    it('junta las sucursales con el mismo precio y muestra la más cercana', async () => {
      const { offers } = await get<Offers>(`/api/products/1/offers?${HERE}`);
      expect(offers[0]).toMatchObject({ branches: 2, lat: -34.601 });
    });

    it('sin ubicación, solo tiendas online', async () => {
      const { offers } = await get<Offers>('/api/products/1/offers');
      expect(offers.map((offer) => offer.chain)).toEqual(['Coto']);
    });

    it('una tienda online regional sale solo donde entrega', async () => {
      const chains = async (place: string) =>
        (await get<Offers>(`/api/products/1/offers?${place}`)).offers.map(
          (offer) => offer.chain,
        );
      await db.query(
        `UPDATE stores SET lat = -31.4, lng = -64.2, delivery_km = 60
         WHERE id = 3`,
      );
      try {
        expect(await chains(HERE)).toEqual(['Vea']);
        expect(await chains('lat=-31.5&lng=-64.3')).toContain('Coto');
      } finally {
        await db.query(
          `UPDATE stores SET lat = NULL, lng = NULL, delivery_km = NULL
           WHERE id = 3`,
        );
      }
    });

    it('pide latitud y longitud juntas, y que existan', async () => {
      await get('/api/products/1/offers?lat=-34.6', 400);
      await get('/api/products/1/offers?lat=-34.6&lng=200', 400);
    });

    it('promos de ese día: respeta el día de la semana y el vencimiento', async () => {
      const { promotions } = await app
        .get(CatalogService)
        .findOffers('1', { lat: -34.6, lng: -58.4, km: 5 }, '2026-12-23');
      expect(promotions).toMatchObject([
        { title: 'Miércoles 20%', issuers: ['Banco Nación'], chainIds: [1] },
        { title: 'Socios 10%', issuers: ['Mi Carrefour'], chainIds: [1] },
        // Las que son solo para algunos, al final
        { title: 'Jubilados 50%', audience: 'jubilados' },
      ]);
    });

    it('dice de qué club es un precio para socios', async () => {
      const { offers } = await get<Offers>('/api/products/2/offers');
      expect(offers).toMatchObject([
        { cents: 400000, offerCents: 320000, club: 'Mi Carrefour' },
      ]);
    });
  });

  describe('la lista', () => {
    it('los precios de hoy, en el orden pedido', async () => {
      const rows = await get<Row[]>('/api/products/list?ids=2,1,13');
      // El que ya nadie vende no sale
      expect(rows.map((row) => row.id)).toEqual(['2', '1']);
      await get('/api/products/list?ids=hola', 400);
    });

    it('cada uno con el lugar donde sale menos cerca', async () => {
      const path = '/api/products/list?ids=1,5';
      expect(await get<Row[]>(`${path}&${HERE}`)).toMatchObject([
        { id: '1', here: { cents: 200000, chain: 'Vea', km: 0.1 } },
        { id: '5', here: { cents: 350000, chain: 'Vea', isOnline: false } },
      ]);
      // Sin ubicación cuentan solo las tiendas online
      expect(await get<Row[]>(path)).toMatchObject([
        { here: { cents: 210000, chain: 'Coto', isOnline: true, km: null } },
        { here: null },
      ]);
    });

    it('lo que sale entera en cada cadena, primero donde está todo', async () => {
      const path = `/api/basket?items=1:2,2:1,5:1&${HERE}`;
      expect(await get<Row[]>(path)).toMatchObject([
        {
          chain: 'Vea',
          // 2 × 2.000 + 3.000 + 3.500
          cents: 1050000,
          prices: { 1: 200000, 2: 300000, 5: 350000 },
          km: 0.1,
        },
        { chain: 'Coto', cents: 820000, prices: { 1: 210000, 2: 400000 } },
      ]);
    });

    it('sin ubicación solo cuenta las tiendas online', async () => {
      const rows = await get<Row[]>('/api/basket?items=1:1');
      expect(rows).toMatchObject([{ chain: 'Coto', cents: 210000 }]);
      await get('/api/basket?items=1', 400);
    });
  });

  describe('¿cuál me conviene?', () => {
    type Result = Row & { items: Row[]; sizes: Row[] };
    const ids = (result: Result) => result.items.map((item) => item.id);

    it('por kilo, sin los precios que no pueden ser', async () => {
      const result = await get<Result>(`/api/categories/1/comparison?${HERE}`);
      expect(result).toMatchObject({
        kind: 'consumable',
        unit: 'kg',
        total: 4,
      });
      // Afuera el precio viejo (6) y la caja de 20 con precio de paquete (11)
      expect(ids(result)).toEqual(['2', '5', '1', '9']);
      expect(result.items[0]).toMatchObject({
        centsPerUnit: 300000,
        chain: 'Vea',
        rank: 1,
      });
      // Lo del medio entre 3.000, 3.500, 4.000 y 18.000 por kilo
      expect(result.typicalCents).toBe(375000);
    });

    it('el producto que se mira sale siempre, con su puesto', async () => {
      const path = `/api/categories/1/comparison?${HERE}&productId=6`;
      expect(ids(await get<Result>(path))).toContain('6');
    });

    it('por año: el más caro puede salir mejor', async () => {
      const path = '/api/categories/2/comparison?productId=3';
      const result = await get<Result>(path);
      expect(result).toMatchObject({ kind: 'durable', size: 1, total: 3 });
      expect(result.items).toMatchObject([
        {
          id: '3',
          years: 15,
          isBrandData: true,
          durabilityScore: 7.5,
          repairAge: { years: 6.8, cases: 39 },
        },
        { id: '4', isBrandData: false, durabilityScore: null, repairAge: null },
        { id: '7', categoryIsEstimated: true },
      ]);
      // Por año: $ 40.000, $ 41.667 y $ 58.333
      expect(result.typicalCents).toBe(4166667);
    });

    it('lo que dura también se compara con los precios de ahí', async () => {
      const path = '/api/categories/8/comparison';
      expect((await get<Result>(path)).items).toMatchObject([
        { id: '41', cents: 8000000, chain: 'Coto' },
        { id: '40', cents: 10000000, chain: 'Coto' },
      ]);
      const inCordoba = await get<Result>(`${path}?lat=-31.4&lng=-64.2`);
      expect(inCordoba.items).toMatchObject([
        { id: '42', cents: 4000000, chain: 'Día' },
        { id: '40', cents: 5000000, chain: 'Día' },
        { id: '41', cents: 8000000, chain: 'Coto' },
      ]);
    });

    it('el que se mira sale igual, con el precio de otra zona', async () => {
      const path = '/api/categories/8/comparison?productId=42';
      expect((await get<Result>(path)).items).toContainEqual(
        expect.objectContaining({ id: '42', cents: 4000000, chain: null }),
      );
    });

    it('una marca sin datos usa el promedio del mismo estudio', async () => {
      const { items } = await get<Result>('/api/categories/2/comparison');
      // (15 años × 300 personas + 3 × 100) / 400, no los 30 de otro estudio
      expect(items.find((item) => item.id === '4')).toMatchObject({
        years: 12,
        sources: 'PROMPT',
      });
    });

    it('una estimación de la marca cuenta, pero avisa y no cambia el promedio', async () => {
      await db.query(`INSERT INTO lifespans
        (source_id, category_id, brand_id, years, sample_size)
        VALUES (4, 2, 2, 20, 9000)`);
      const { items } = await get<Result>('/api/categories/2/comparison');
      await db.query('DELETE FROM lifespans WHERE source_id = 4');
      const of = (id: string) => items.find((item) => item.id === id);
      expect(of('4')).toMatchObject({
        years: 20,
        isBrandData: true,
        isEstimate: true,
        sources: 'Arreglos',
      });
      expect(of('3')).toMatchObject({ years: 15, isEstimate: false });
      expect(of('7')).toMatchObject({ years: 12, isBrandData: false });
    });

    it('trae siempre el primero con datos de su marca', async () => {
      await db.query(`
        INSERT INTO products (id, name, category_id)
          OVERRIDING SYSTEM VALUE
          SELECT 500 + n, 'Lavarropas 7 kg número ' || n, 2
          FROM generate_series(1, 60) n;
        INSERT INTO prices
          (product_id, group_id, source_id, list_cents, valid_from)
          SELECT 500 + n, 3, 1, 30000000, '2026-12-23'
          FROM generate_series(1, 60) n;
        INSERT INTO products (id, name, category_id, brand_id)
          OVERRIDING SYSTEM VALUE VALUES
          (561, 'Lavarropas Drean 7 kg caro', 2, 1),
          (562, 'Lavarropas Drean 7 kg carísimo', 2, 1);
        INSERT INTO prices
          (product_id, group_id, source_id, list_cents, valid_from) VALUES
          (561, 3, 1, 100000000, '2026-12-23'),
          (562, 3, 1, 130000000, '2026-12-23');`);
      await refreshSummaries(db);
      const path = '/api/categories/2/comparison';
      const { items } = await get<Result>(path);
      const viewed = await get<Result>(`${path}?productId=562`);
      await db.query(`DELETE FROM prices WHERE product_id > 500;
        DELETE FROM product_summaries WHERE product_id > 500;
        DELETE FROM products WHERE id > 500;`);
      expect(items).toHaveLength(51);
      expect(items.at(-1)).toMatchObject({ id: '3', isBrandData: true });
      // De un precio parecido: el primero sin datos de su marca y el primero con
      expect(ids(viewed).slice(50)).toEqual(['3', '7', '561', '562']);
    });

    it('compara tamaños parecidos, o todos si se pide', async () => {
      const path = '/api/categories/2/comparison';
      const { sizes } = await get<Result>(path);
      expect(sizes).toEqual([
        { id: 0, label: 'Hasta 6 kg', products: 1 },
        { id: 1, label: '6,5 a 8 kg', products: 4 },
        { id: 3, label: 'Semiautomáticos', products: 1 },
      ]);
      expect(ids(await get<Result>(`${path}?size=0`))).toEqual(['10']);
      expect(ids(await get<Result>(`${path}?size=-1`))).toContain('10');
    });

    it('un semiautomático no compite con los automáticos', async () => {
      const path = '/api/categories/2/comparison';
      expect(ids(await get<Result>(`${path}?productId=3`))).not.toContain('16');
      const own = await get<Result>(`${path}?productId=16`);
      expect(own.size).toBe(3);
      expect(ids(own)).toEqual(['16']);
    });

    it('separa lo que es otro aparato, sin esconder lo barato', async () => {
      const path = '/api/categories/7/comparison';
      const electric = await get<Result>(`${path}?productId=31`);
      expect(electric.sizes).toEqual([
        { id: 0, label: 'Eléctricos', products: 2 },
        { id: 1, label: 'A gas o a leña', products: 1 },
      ]);
      expect(ids(electric)).toEqual(['31', '32']);
      expect(ids(await get<Result>(`${path}?productId=30`))).toEqual(['30']);
    });

    it('sin tamaños no esconde lo barato de verdad', async () => {
      const result = await get<Result>('/api/categories/4/comparison');
      expect(ids(result)).toEqual(['15', '14']);
    });

    it('sin años de vida útil, solo dice el precio', async () => {
      const { items, typicalCents } = await get<Result>(
        '/api/categories/3/comparison',
      );
      expect(items).toMatchObject([{ years: null, centsPerYear: null }]);
      expect(typicalCents).toBe(500000);
    });

    it('cuánto se arregla', async () => {
      const { repairs } = await get<Result>('/api/categories/2/comparison');
      expect(repairs).toEqual([
        { fault: 'No desagota', cases: 40, repairedPercent: 75 },
        { fault: 'No enciende', cases: 10, repairedPercent: 20 },
      ]);
    });

    it('avisa si la categoría no existe', () =>
      get('/api/categories/99/comparison', 404));
  });

  describe('el inicio', () => {
    const deals = (query = '') =>
      get<Row[]>(`/api/deals${query}`).then((rows) => rows.map((r) => r.id));

    it('lo más rebajado de cada categoría, contra lo que sale normalmente', async () => {
      // Afuera el "antes" inflado, el mal cargado, el que pide llevar dos, el
      // que no tiene foto y el que está en otra provincia
      expect(await get(`/api/deals?${HERE}`)).toMatchObject([
        {
          id: '20',
          cents: 600000,
          wasCents: 1000000,
          percent: 40,
          chain: 'Carrefour Market',
          isOnline: false,
          km: 0.3,
        },
      ]);
      expect(await deals('?lat=-31.4&lng=-64.2')).toEqual(['25']);
    });

    it('las ofertas de unas cadenas, o solo online si no hay ubicación', async () => {
      expect(await deals(`?${HERE}&chains=4,5`)).toEqual(['20']);
      expect(await deals(`?${HERE}&chains=1`)).toEqual([]);
      expect(await deals()).toEqual([]);
      await get('/api/deals?chains=hola', 400);
    });

    it('una oferta que se termina desaparece', async () => {
      const saved = () =>
        db.query<Row[]>('SELECT * FROM deals ORDER BY product_id');
      const before = await saved();
      expect(before.map((row) => row.product_id)).toEqual(['20', '21', '25']);
      await refreshDeals(db);
      expect(await saved()).toEqual(before);

      await db.query(
        'UPDATE prices SET promo1_cents = NULL, promo1_text = NULL WHERE product_id = 21',
      );
      await refreshSummaries(db);
      await refreshDeals(db);
      expect(await saved()).toEqual(
        before.filter((row) => row.product_id !== '21'),
      );
    });

    it('los locales: las cadenas de una misma marca van juntas', async () => {
      expect(await get('/api/shops')).toEqual([
        {
          name: 'Carrefour',
          chainIds: [4, 5],
          branches: 26,
          nearby: 0,
          isOnline: false,
        },
        { name: 'Vea', chainIds: [1], branches: 2, nearby: 0, isOnline: false },
        { name: 'Día', chainIds: [2], branches: 1, nearby: 0, isOnline: false },
        {
          name: 'Coto',
          chainIds: [3],
          branches: 0,
          nearby: 0,
          isOnline: true,
        },
      ]);
    });

    it('los locales: cuántas sucursales tiene cada uno cerca', async () => {
      const nearby = async (place: string) => {
        const shops = await get<ShopBrand[]>(`/api/shops?${place}`);
        return shops.map((shop) => `${shop.name}: ${shop.nearby}`);
      };
      expect(await nearby(HERE)).toEqual([
        'Carrefour: 25',
        'Vea: 2',
        'Día: 0',
        'Coto: 0',
      ]);
      expect(await nearby('lat=-31.5&lng=-64.3')).toContain('Carrefour: 1');
    });

    it('con qué conviene pagar hoy, por banco', async () => {
      const byIssuer = await app
        .get(CatalogService)
        .findPromotions('2026-12-23');
      expect(byIssuer).toMatchObject([
        {
          issuer: 'Banco Nación',
          kind: 'bank',
          promotions: [
            { title: 'Miércoles 20%', audience: null, shops: ['Vea'] },
            { title: 'Jubilados 50%', audience: 'jubilados' },
          ],
        },
        { issuer: 'Mi Carrefour', kind: 'club' },
      ]);
      await get('/api/promotions/today');
    });

    it('qué tarjetas y clubes se pueden marcar', async () => {
      const options = await app
        .get(CatalogService)
        .findPaymentOptions('2026-12-23');
      // La billetera solo tiene una promo vencida
      expect(options).toMatchObject({ banks: ['Banco Nación'], wallets: [] });
      expect(options.clubs.map((club) => club.name)).toContain('Club Día');
      await get('/api/payment-options');
    });

    it('las categorías traen la foto de su producto más vendido', async () => {
      const [yerba] = await get<Row[]>('/api/categories');
      expect(yerba.imageUrl).toBe('https://fotos.test/1.jpg');
    });
  });

  it('categorías: las elegidas, en orden, o las que coinciden', async () => {
    const names = (path: string) =>
      get<Row[]>(path).then((rows) => rows.map((row) => row.name));
    expect(await names('/api/categories')).toEqual([
      'Yerba',
      'Lavarropas',
      'Notebook',
    ]);
    expect(await names('/api/categories?search=LAVA')).toEqual(['Lavarropas']);
  });

  it('el resumen se actualiza y olvida lo que ya no se vende', async () => {
    const summaries = () =>
      db.query<Row[]>('SELECT * FROM product_summaries ORDER BY product_id');
    const before = await summaries();
    await refreshSummaries(db);
    expect(await summaries()).toEqual(before);

    await db.query(
      `UPDATE prices SET valid_to = '2026-12-23' WHERE product_id = 12`,
    );
    await refreshSummaries(db);
    expect(await summaries()).toEqual(
      before.filter((row) => row.product_id !== '12'),
    );
  });
});
