// src/importers/sepa/run.ts
// Uso: npm run import:sepa -- ruta/al/sepa_2026-12-22.zip [otro.zip ...]
import { connect } from '../shared/database';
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

async function main() {
  const paths = process.argv.slice(2);
  if (paths.length === 0) throw new Error('Falta la ruta del ZIP del SEPA');
  const db = await connect();
  try {
    let failed = 0;
    for (const path of paths) {
      console.log(path);
      const results = await importSepa(db, path, print);
      failed += results.filter((r) => r.status === 'failed').length;
    }
    if (failed > 0) process.exitCode = 1;
  } finally {
    await db.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
