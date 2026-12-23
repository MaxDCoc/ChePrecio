// src/importers/sepa/run.ts
// Uso: npm run import:sepa -- ruta/al/sepa_2026-12-22.zip [otro.zip ...]
import { runImporter } from '../shared/run-importer';
import { type ChainResult, importSepa } from './sepa-importer';

function print(result: ChainResult) {
  const detail =
    result.status === 'ok'
      ? `${result.rowsSaved} de ${result.rowsRead} precios`
      : result.detail;
  console.log(
    `${result.status.padEnd(8)}${result.chain} (${result.dataDate}): ${detail}`,
  );
}

runImporter(async (db, paths) => {
  if (paths.length === 0) throw new Error('Falta la ruta del ZIP del SEPA');
  for (const path of paths) {
    console.log(path);
    const results = await importSepa(db, path, print);
    if (results.some((result) => result.status === 'failed')) {
      process.exitCode = 1;
    }
  }
});
