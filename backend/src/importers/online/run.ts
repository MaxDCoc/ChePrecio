// src/importers/online/run.ts
// Uso: npm run import:online -- [carpeta para guardar lo que baja]
import { removeUnusedGroups } from '../shared/prices';
import { runImporter } from '../shared/run-importer';
import { fetchStores } from './fetch-stores';
import { recordFailure, saveOnlineStore } from './online-importer';

runImporter(async (db, [folder]) => {
  const today = new Date().toISOString().slice(0, 10);
  // Se bajan todas juntas, pero se guardan de a una y en orden
  for (const { store, offers, error } of await fetchStores(db, folder)) {
    if (offers) {
      const saved = await saveOnlineStore(db, store, offers, today);
      console.log(`ok      ${store.name}: ${saved} precios`);
    } else {
      await recordFailure(db, store, today, error ?? 'sin datos');
      console.log(`failed  ${store.name}: ${error}`);
      process.exitCode = 1;
    }
  }
  await removeUnusedGroups(db);
});
