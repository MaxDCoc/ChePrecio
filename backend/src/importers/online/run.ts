// src/importers/online/run.ts
// Uso: npm run import:online -- [--solo Tienda] [--sin Tienda] [carpeta]
// En la carpeta guarda lo que baja, para no empezar de cero si se corta
import { parseArgs } from 'util';
import { BRANCH_WEBS } from '../branches/branch-stock';
import { checkAllBranches } from '../branches/branches-importer';
import { removeUnusedGroups } from '../shared/prices';
import { runImporter, SOURCE_FAILED } from '../shared/run-importer';
import { refreshDeals } from '../shared/deals';
import {
  makeRoom,
  shrinkIndexes,
  tidyPrices,
  warmSearch,
} from '../shared/speed';
import { refreshSummaries } from '../shared/summaries';
import { fetchStores } from './fetch-stores';
import { recordFailure, saveOnlineStore } from './online-importer';
import { chooseStores } from './stores';

runImporter(async (db, args) => {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      solo: { type: 'string', multiple: true },
      sin: { type: 'string', multiple: true },
    },
  });
  const stores = chooseStores(values);
  const today = new Date().toISOString().slice(0, 10);
  // Se bajan todas juntas, pero se guardan de a una y en orden
  const fetched = await fetchStores(db, stores, positionals[0]);
  await makeRoom(db, today);
  for (const { store, offers, error } of fetched) {
    if (offers) {
      const saved = await saveOnlineStore(db, store, offers, today);
      console.log(`ok      ${store.name}: ${saved} precios`);
    } else {
      await recordFailure(db, store, today, error ?? 'sin datos');
      console.log(`failed  ${store.name}: ${error}`);
      process.exitCode = SOURCE_FAILED;
    }
  }
  // Con lo que hoy se vende online ya cargado, se revisa lo demás. Si una web no
  // contesta, queda lo que se sabía de ayer.
  const saved = fetched.filter(({ offers }) => offers);
  const webs = BRANCH_WEBS.filter(({ chains }) =>
    saved.some(({ store }) => chains.includes(store.chain)),
  );
  await checkAllBranches(db, webs);
  await removeUnusedGroups(db);
  await refreshSummaries(db);
  await refreshDeals(db);
  await tidyPrices(db);
  await shrinkIndexes(db);
  await warmSearch(db);
});
