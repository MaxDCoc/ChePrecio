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
});
