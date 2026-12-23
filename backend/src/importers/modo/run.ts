// src/importers/modo/run.ts
// Uso: npm run import:modo
import { runImporter } from '../shared/run-importer';
import { importModo } from './modo-importer';

runImporter(async (db) => {
  const result = await importModo(db);
  console.log(
    `MODO: ${result.saved} promos guardadas de ${result.pages} páginas ` +
      `(${result.finished} ya terminaron)`,
  );
  console.log(`Sin cadena: ${result.skippedMerchants.join(', ')}`);
});
