// src/importers/cuenta-dni/run.ts
// Uso: npm run import:cuenta-dni
import { runImporter, SOURCE_FAILED } from '../shared/run-importer';
import { importCuentaDni } from './cuenta-dni-importer';

runImporter(async (db) => {
  try {
    const result = await importCuentaDni(db);
    console.log(`Cuenta DNI: ${result.saved} promos de ${result.read}`);
    console.log(`Sin cadena: ${result.skippedMerchants.join(', ')}`);
  } catch (error) {
    console.log(`failed  Cuenta DNI: ${String(error)}`);
    process.exitCode = SOURCE_FAILED;
  }
});
