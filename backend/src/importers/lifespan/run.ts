// src/importers/lifespan/run.ts
// Uso: npm run import:lifespan -- ruta/al/open-repair.csv
import { runImporter } from '../shared/run-importer';
import { importLifespans, importRepairs } from './lifespan-importer';

runImporter(async (db, [csvPath]) => {
  console.log(`Duración: ${await importLifespans(db)} datos`);
  if (!csvPath) return;
  const { rowsRead, rowsSaved } = await importRepairs(db, csvPath);
  console.log(`Reparaciones: ${rowsSaved} datos de ${rowsRead} arreglos`);
});
