// src/importers/cuenta-dni/run.ts
// Uso: npm run import:cuenta-dni
import { runImporter } from '../shared/run-importer';
import { importCuentaDni } from './cuenta-dni-importer';

runImporter(async (db) => {
  const result = await importCuentaDni(db);
  console.log(`Cuenta DNI: ${result.saved} promos de ${result.read}`);
  console.log(`Sin cadena: ${result.skippedMerchants.join(', ')}`);
});
