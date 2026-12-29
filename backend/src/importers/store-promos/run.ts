// src/importers/store-promos/run.ts
// Uso: npm run import:store-promos
import { runImporter, SOURCE_FAILED } from '../shared/run-importer';
import {
  CARREFOUR,
  CHANGOMAS,
  importStorePromos,
} from './store-promos-importer';

runImporter(async (db) => {
  const today = new Date().toISOString().slice(0, 10);
  for (const store of [CARREFOUR, CHANGOMAS]) {
    try {
      const { saved } = await importStorePromos(db, store, today);
      console.log(`ok      ${store.name}: ${saved}`);
    } catch (error) {
      // Si una página cambió, la otra se carga igual
      console.log(`failed  ${store.name}: ${String(error)}`);
      process.exitCode = SOURCE_FAILED;
    }
  }
});
