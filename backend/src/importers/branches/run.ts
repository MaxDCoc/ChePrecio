// src/importers/branches/run.ts
// Uso: npm run import:branches                  todas
//      npm run import:branches -- Carrefour     solo esa web
// Lo mismo que hace import:online al final, sin volver a bajar las tiendas
import { refreshDeals } from '../shared/deals';
import { removeUnusedGroups } from '../shared/prices';
import { runImporter } from '../shared/run-importer';
import { shrinkIndexes, tidyPrices } from '../shared/speed';
import { refreshSummaries } from '../shared/summaries';
import { BRANCH_WEBS } from './branch-stock';
import { checkAllBranches } from './branches-importer';

runImporter(async (db, names) => {
  const webs = BRANCH_WEBS.filter(
    ({ name }) => names.length === 0 || names.includes(name),
  );
  await checkAllBranches(db, webs);
  await removeUnusedGroups(db);
  await refreshSummaries(db);
  await refreshDeals(db);
  await tidyPrices(db);
  await shrinkIndexes(db);
});
