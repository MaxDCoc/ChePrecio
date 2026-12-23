// src/importers/lifespan/run.ts
// Uso: npm run import:lifespan                  baja la última edición
//      npm run import:lifespan -- archivo.csv   carga la que ya tenemos
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { runImporter } from '../shared/run-importer';
import { downloadLatestRepairs } from './latest-repairs';
import { importLifespans, importRepairs } from './lifespan-importer';

runImporter(async (db, [csvPath]) => {
  console.log(`Duración: ${await importLifespans(db)} datos`);
  const folder = await mkdtemp(join(tmpdir(), 'repairs-'));
  try {
    const path = csvPath ?? (await downloadLatestRepairs(db, folder));
    if (!path) return;
    const { rowsRead, rowsSaved } = await importRepairs(db, path);
    console.log(`Reparaciones: ${rowsSaved} datos de ${rowsRead} arreglos`);
  } finally {
    await rm(folder, { recursive: true });
  }
});
