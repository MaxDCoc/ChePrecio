// src/importers/lifespan/run.ts
// Uso: npm run import:lifespan                  baja la última edición
//      npm run import:lifespan -- archivo.csv   carga la que ya tenemos
import { mkdtemp, readFile, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { basename, join } from 'path';
import { downloadFile, inParallel } from '../shared/http';
import { runImporter } from '../shared/run-importer';
import { DURABILITY_FILES, readScores } from './durability-index';
import { downloadLatestRepairs } from './latest-repairs';
import {
  importLifespans,
  importRepairs,
  importScores,
} from './lifespan-importer';

runImporter(async (db, [csvPath]) => {
  console.log(`Duración: ${await importLifespans(db)} datos`);
  const folder = await mkdtemp(join(tmpdir(), 'repairs-'));
  try {
    const files = await inParallel(DURABILITY_FILES, 2, async (url) => {
      const path = join(folder, basename(url));
      await downloadFile(url, path);
      return readScores(await readFile(path));
    });
    await importScores(db, files.flat());
    console.log(`Puntajes de durabilidad: ${files.flat().length} modelos`);

    const path = csvPath ?? (await downloadLatestRepairs(db, folder));
    if (!path) return;
    const { rowsRead, rowsSaved } = await importRepairs(db, path);
    console.log(`Reparaciones: ${rowsSaved} datos de ${rowsRead} arreglos`);
  } finally {
    await rm(folder, { recursive: true });
  }
});
