// src/importers/lifespan/lifespan-importer.ts
import { createReadStream } from 'fs';
import type { DataSource } from 'typeorm';
import { brandKey } from '../shared/brand';
import { saveCategories } from '../shared/categories';
import {
  type Database,
  findSourceId,
  recordRun,
  select,
  sendRows,
} from '../shared/database';
import { saveBrands } from '../shared/products';
import { DURABILITY_SOURCE, type DurabilityScore } from './durability-index';
import {
  EWASTE_GUIDE,
  HOP_STUDY,
  PERU_STUDY,
  weibullMean,
} from './general-studies';
import { PROMPT_STUDY } from './prompt-study';
import { REFERENCE_YEARS, REFERENCES } from './reference-years';
import { type BrandAge, countRepairs } from './repairs';

interface Lifespan {
  category: string;
  brand: string | null;
  years: number;
  sample: number | null;
  region: string;
  studyYear: number;
  notes: string | null;
}

const ANY_FAULT = 'Cualquier falla';

export const REPAIRS_SOURCE = {
  name: 'Open Repair Alliance',
  kind: 'repairs',
  url: 'https://openrepair.org/open-data/downloads/',
  license: 'CC BY-SA 4.0',
};

export async function importLifespans(db: DataSource): Promise<number> {
  const byBrand = Object.entries(PROMPT_STUDY).flatMap(([category, brands]) =>
    brands.map(
      ([brand, sample, years, months, approximate]): Lifespan => ({
        category,
        brand,
        years: years + months / 12,
        sample,
        region: 'Unión Europea',
        studyYear: 2021,
        notes: approximate
          ? 'Marca nueva en el mercado estudiado: promedio menos preciso'
          : null,
      }),
    ),
  );
  const guide = EWASTE_GUIDE.map(
    ([category, shape, scale, notes]): Lifespan => ({
      category,
      brand: null,
      years: weibullMean(shape, scale),
      sample: null,
      region: 'Unión Europea',
      studyYear: 2026,
      notes: notes ?? null,
    }),
  );
  const france = HOP_STUDY.map(
    ([category, years, studyYear]): Lifespan => ({
      category,
      brand: null,
      years,
      sample: null,
      region: 'Francia',
      studyYear,
      notes: 'Años de uso promedio',
    }),
  );
  const peru = PERU_STUDY.map(
    ([category, years, notes]): Lifespan => ({
      category,
      brand: null,
      years,
      sample: null,
      region: 'Perú',
      studyYear: 2024,
      notes: ['Estimación a partir de una encuesta', notes]
        .filter(Boolean)
        .join('. '),
    }),
  );

  await saveLifespans(db, byBrand, {
    name: 'PROMPT',
    url: 'https://cdn.shopify.com/s/files/1/0730/6647/9944/files/2021_PROMPT-lifecycle-and-replacement-reasons-report.pdf',
  });
  await saveLifespans(db, guide, {
    name: 'Guía de residuos electrónicos (ONU)',
    url: 'https://ewastemonitor.info/wp-content/uploads/2026/02/E-waste-Statistics-Guidelines-Third-Edition.pdf',
    license: 'CC BY-NC-SA',
  });
  await saveLifespans(db, france, {
    name: 'HOP',
    url: 'https://www.halteobsolescence.org/durabilite-appareils-obsolescence',
  });
  await saveLifespans(db, peru, {
    name: 'Encuesta de hogares de Perú (PUCP)',
    url: 'https://doi.org/10.21203/rs.3.rs-10399538/v1',
    license: 'CC BY 4.0',
  });
  const references = await saveReferences(db);
  return (
    byBrand.length + guide.length + france.length + peru.length + references
  );
}

// Solo donde no hay ningún estudio: lo medido vale más que una tabla
async function saveReferences(db: DataSource): Promise<number> {
  let saved = 0;
  for (const reference of REFERENCES) {
    const rows = REFERENCE_YEARS.filter(
      ({ source }) => source === reference,
    ).flatMap(({ years, row, categories }) =>
      categories.map((category) => ({ category, years, row })),
    );
    await db.transaction(async (tx) => {
      const { name, url, region, studyYear } = reference;
      const sourceId = await findSourceId(tx, { name, url, kind: 'lifespan' });
      await tx.query('DELETE FROM lifespans WHERE source_id = $1', [sourceId]);
      const added = await select(
        tx,
        `INSERT INTO lifespans
           (source_id, category_id, years, region, study_year, notes)
         SELECT $1, c.id, n.years, $2, $3, n.notes
         FROM unnest($4::text[], $5::numeric[], $6::text[])
           AS n (category, years, notes)
         JOIN categories c ON c.name = n.category AND c.kind = 'durable'
         WHERE NOT EXISTS (
           SELECT 1 FROM lifespans l
           WHERE l.category_id = c.id AND l.brand_id IS NULL)
         RETURNING id`,
        [
          sourceId,
          region,
          studyYear,
          rows.map(({ category }) => category),
          rows.map(({ years }) => years),
          rows.map(({ row }) => row),
        ],
      );
      await recordRun(tx, sourceId, today(), rows.length, added.length);
      saved += added.length;
    });
  }
  return saved;
}

async function saveLifespans(
  db: DataSource,
  rows: Lifespan[],
  source: { name: string; url: string; license?: string },
): Promise<void> {
  await db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, { ...source, kind: 'lifespan' });
    const categories = await saveCategories(
      tx,
      rows.map((row) => row.category),
      'durable',
    );
    const brands = await saveBrands(
      tx,
      rows.flatMap((row) => row.brand ?? []),
    );
    await sendRows(
      tx,
      rows,
      `INSERT INTO lifespans (source_id, category_id, brand_id, years,
         sample_size, region, study_year, notes)
       SELECT ${sourceId}, n.* FROM unnest($1::int[], $2::int[], $3::numeric[],
         $4::int[], $5::text[], $6::smallint[], $7::text[]) AS n
       ON CONFLICT (category_id, brand_id, model, source_id, study_year)
       DO UPDATE SET years = excluded.years, sample_size = excluded.sample_size,
         region = excluded.region, notes = excluded.notes`,
      (row) => [
        categories.get(row.category),
        row.brand && brands.get(brandKey(row.brand)),
        row.years.toFixed(1),
        row.sample,
        row.region,
        row.studyYear,
        row.notes,
      ],
    );
    await recordRun(tx, sourceId, today(), rows.length, rows.length);
  });
}

export async function importScores(
  db: DataSource,
  scores: DurabilityScore[],
): Promise<void> {
  await db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, DURABILITY_SOURCE);
    const categories = await saveCategories(
      tx,
      scores.map((score) => score.category),
      'durable',
    );
    const brands = await saveBrands(
      tx,
      scores.map((score) => score.brand),
    );
    await sendRows(
      tx,
      scores,
      `INSERT INTO durability_scores (source_id, category_id, brand_id, model,
         score, reliability, repairability)
       SELECT ${sourceId}, n.* FROM unnest($1::int[], $2::int[], $3::text[],
         $4::numeric[], $5::numeric[], $6::numeric[]) AS n
       ON CONFLICT (category_id, brand_id, model, source_id)
       DO UPDATE SET score = excluded.score, reliability = excluded.reliability,
         repairability = excluded.repairability`,
      (score) => [
        categories.get(score.category),
        brands.get(brandKey(score.brand)),
        score.model,
        score.score.toFixed(1),
        score.reliability.toFixed(1),
        score.repairability.toFixed(1),
      ],
    );
    await recordRun(tx, sourceId, today(), scores.length, scores.length);
  });
}

// Open Repair: intentos de reparación en talleres comunitarios.
// Dice qué tan seguido se puede arreglar algo, no cada cuánto se rompe.
export async function importRepairs(
  db: DataSource,
  csvPath: string,
): Promise<{ rowsRead: number; rowsSaved: number }> {
  const { counts, ages, rowsRead, lastDate } = await countRepairs(
    createReadStream(csvPath),
  );
  await db.transaction(async (tx) => {
    const sourceId = await findSourceId(tx, REPAIRS_SOURCE);
    const categories = await saveCategories(
      tx,
      counts.map((count) => count.category),
      'durable',
    );
    const brands = await saveBrands(
      tx,
      counts.flatMap((count) => count.brand ?? []),
    );
    await sendRows(
      tx,
      counts,
      `INSERT INTO failures (source_id, fault, category_id, brand_id, cases, repaired)
       SELECT ${sourceId}, '${ANY_FAULT}', n.*
       FROM unnest($1::int[], $2::int[], $3::int[], $4::int[]) AS n
       ON CONFLICT (category_id, brand_id, fault, source_id)
       DO UPDATE SET cases = excluded.cases, repaired = excluded.repaired`,
      (count) => [
        categories.get(count.category),
        count.brand && brands.get(brandKey(count.brand)),
        count.cases,
        count.repaired,
      ],
    );
    await saveEstimates(tx, sourceId, ages, Number(lastDate.slice(0, 4)));
    await recordRun(tx, sourceId, lastDate, rowsRead, counts.length);
  });
  return { rowsRead, rowsSaved: counts.length };
}

// Una marca que se arregla un 20% más vieja no dura un 20% más, sino algo
// menos: es la relación que hay en las marcas de PROMPT que están en los dos
const AGE_TO_YEARS = 0.66;

// Cuánto dura cada marca, para las que no están en ningún estudio: lo normal
// en su categoría, corregido por la edad a la que se lleva a arreglar
async function saveEstimates(
  tx: Database,
  sourceId: number,
  ages: BrandAge[],
  year: number,
): Promise<void> {
  const categories = await saveCategories(
    tx,
    ages.map((age) => age.category),
    'durable',
  );
  const brands = await saveBrands(
    tx,
    ages.map((age) => age.brand),
  );
  // Cada edición reemplaza a la anterior
  await tx.query('DELETE FROM lifespans WHERE source_id = $1', [sourceId]);
  await sendRows(
    tx,
    ages,
    `INSERT INTO lifespans (source_id, category_id, brand_id, years,
       sample_size, study_year, notes)
     SELECT ${sourceId}, n.category_id, n.brand_id, round(t.years * n.factor, 1),
       n.cases, ${year}, 'Estimado por la edad a la que se lleva a arreglar'
     FROM unnest($1::int[], $2::int[], $3::numeric[], $4::int[])
       AS n (category_id, brand_id, factor, cases)
     CROSS JOIN LATERAL (
       SELECT COALESCE(
         sum(years * sample_size) FILTER (WHERE brand_id IS NOT NULL)
           / sum(sample_size) FILTER (WHERE brand_id IS NOT NULL),
         avg(years)) AS years
       FROM lifespans l
       WHERE l.category_id = n.category_id AND l.source_id <> ${sourceId}
     ) t
     WHERE t.years IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM lifespans l
       WHERE l.category_id = n.category_id AND l.brand_id = n.brand_id
         AND l.source_id <> ${sourceId})`,
    (age) => [
      categories.get(age.category),
      brands.get(brandKey(age.brand)),
      (age.ratio ** AGE_TO_YEARS).toFixed(4),
      age.cases,
    ],
  );
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}
