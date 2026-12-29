import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { DataSource } from 'typeorm';
import {
  importLifespans,
  importRepairs,
  importScores,
} from '../src/importers/lifespan/lifespan-importer';
import { createTestDatabase } from './test-database';

describe('Importador de duración y reparaciones', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  beforeAll(async () => ({ db, destroy } = await createTestDatabase()));
  afterAll(() => destroy());

  it('guarda años por marca y por categoría, y se puede repetir', async () => {
    const saved = await importLifespans(db);
    await importLifespans(db);
    const [{ n }] = await db.query<{ n: number }[]>(
      'SELECT count(*)::int AS n FROM lifespans',
    );
    expect(n).toBe(saved);

    const rows = await db.query<Record<string, unknown>[]>(
      `SELECT s.name AS source, b.name AS brand, l.years::float AS years
       FROM lifespans l JOIN categories c ON c.id = l.category_id
       JOIN sources s ON s.id = l.source_id
       LEFT JOIN brands b ON b.id = l.brand_id
       WHERE c.name = 'Lavarropas' AND (b.name = 'Miele' OR b.id IS NULL)
       ORDER BY l.years DESC`,
    );
    // Cuatro fuentes distintas para el mismo producto
    expect(rows).toEqual([
      { source: 'PROMPT', brand: 'Miele', years: 15.8 },
      {
        source: 'Guía de residuos electrónicos (ONU)',
        brand: null,
        years: 11.8,
      },
      {
        source: 'Encuesta de hogares de Perú (PUCP)',
        brand: null,
        years: 9.7,
      },
      { source: 'HOP', brand: null, years: 8.1 },
    ]);
  });

  it('usa las tablas por tipo solo donde no hay estudios', async () => {
    await db.query(
      `INSERT INTO categories (name, kind) VALUES
         ('Mesas', 'durable'), ('Vasos', 'durable'), ('Colgantes', 'consumable')`,
    );
    const find = () =>
      db.query(
        `SELECT c.name, l.years::float AS years
         FROM lifespans l JOIN categories c ON c.id = l.category_id
         JOIN sources s ON s.id = l.source_id
         WHERE s.name LIKE 'Tabla%' ORDER BY c.name`,
      );
    await importLifespans(db);
    expect(await find()).toEqual([
      { name: 'Mesas', years: 10 },
      { name: 'Vasos', years: 5 },
    ]);
    await db.query(
      `INSERT INTO sources (name, kind) VALUES ('Estudio nuevo', 'lifespan')`,
    );
    await db.query(
      `INSERT INTO lifespans (source_id, category_id, years)
       SELECT s.id, c.id, 9 FROM sources s, categories c
       WHERE s.name = 'Estudio nuevo' AND c.name = 'Vasos'`,
    );
    await importLifespans(db);
    expect(await find()).toEqual([{ name: 'Mesas', years: 10 }]);
  });

  it('guarda los puntajes de durabilidad y los actualiza', async () => {
    const score = {
      category: 'Lavarropas',
      brand: 'Candy',
      model: 'CSTG 28TMVE/1-47',
      score: 8.1,
      reliability: 7.5,
      repairability: 8.7,
    };
    await importScores(db, [score]);
    await importScores(db, [{ ...score, score: 8.4 }]);
    expect(
      await db.query(
        `SELECT b.name AS brand, d.model, d.score::float AS score
         FROM durability_scores d JOIN brands b ON b.id = d.brand_id`,
      ),
    ).toEqual([{ brand: 'Candy', model: 'CSTG 28TMVE/1-47', score: 8.4 }]);
  });

  it('guarda las reparaciones y se puede repetir', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'cheprecio-ords-'));
    const path = join(folder, 'datos.csv');
    const row = (status: string) => `1,x,Vacuum,Philips,${status},2026-07-31,`;
    await writeFile(
      path,
      [
        'id,partner_product_category,product_category,brand,repair_status,event_date,problem',
        ...Array<string>(40).fill(row('Fixed')),
        ...Array<string>(20).fill(row('End of life')),
      ].join('\n'),
    );
    await importRepairs(db, path);
    await importRepairs(db, path);
    await rm(folder, { recursive: true });

    expect(
      await db.query(
        `SELECT b.name AS brand, f.cases, f.repaired FROM failures f
         LEFT JOIN brands b ON b.id = f.brand_id ORDER BY b.name NULLS FIRST`,
      ),
    ).toEqual([
      { brand: null, cases: 60, repaired: 40 },
      { brand: 'Philips', cases: 60, repaired: 40 },
    ]);
  });

  it('estima cuánto dura una marca que no está en ningún estudio', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'cheprecio-ords-'));
    const path = join(folder, 'datos.csv');
    const rows = (category: string, brand: string, age: number) =>
      Array<string>(30).fill(`${category},${brand},${age},Fixed,2026-07-31`);
    await writeFile(
      path,
      [
        'product_category,brand,product_age,repair_status,event_date',
        ...rows('Toaster', 'Dualit', 12),
        ...rows('Toaster', 'Bosch', 4),
        // De estas ya hay un estudio
        ...rows('Vacuum', 'Miele', 12),
        ...rows('Vacuum', 'Marca Nueva', 4),
      ].join('\n'),
    );
    await importRepairs(db, path);
    await importRepairs(db, path);
    await rm(folder, { recursive: true });

    const saved = await db.query<{ brand: string; ratio: number }[]>(
      `SELECT b.name AS brand, round(l.years / t.years, 1)::float AS ratio
       FROM lifespans l JOIN sources s ON s.id = l.source_id
       JOIN brands b ON b.id = l.brand_id
       CROSS JOIN LATERAL (SELECT avg(years) AS years FROM lifespans g
         WHERE g.category_id = l.category_id AND g.brand_id IS NULL) t
       WHERE s.name = 'Open Repair Alliance' ORDER BY b.name`,
    );
    expect(saved.map((row) => row.brand)).toEqual([
      'Bosch',
      'Dualit',
      'Marca Nueva',
    ]);
    // 1,5 y 0,5 veces la edad normal
    expect(saved.slice(0, 2).map((row) => row.ratio)).toEqual([0.6, 1.3]);
  });
});
