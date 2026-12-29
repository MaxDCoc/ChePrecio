// src/importers/sepa/run.ts
// Uso: npm run import:sepa                      baja y carga el último
//      npm run import:sepa -- archivo.zip ...   carga los que ya tenemos
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import type { DataSource } from 'typeorm';
import { runImporter, SOURCE_FAILED } from '../shared/run-importer';
import { makeRoom } from '../shared/speed';
import { downloadLatestSepa } from './latest-file';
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

async function load(db: DataSource, path: string) {
  console.log(path);
  await makeRoom(db, new Date().toISOString().slice(0, 10));
  const results = await importSepa(db, path, print);
  if (results.some((result) => result.status === 'failed')) {
    process.exitCode = SOURCE_FAILED;
  }
}

runImporter(async (db, paths) => {
  for (const path of paths) await load(db, path);
  if (paths.length > 0) return;

  const folder = await mkdtemp(join(tmpdir(), 'sepa-'));
  try {
    await load(db, await downloadLatestSepa(folder));
  } finally {
    await rm(folder, { recursive: true });
  }
});
