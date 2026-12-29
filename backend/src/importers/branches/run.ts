// src/importers/branches/run.ts
// Uso: npm run import:branches
// Lo mismo que hace import:online al final, sin volver a bajar las tiendas
import { refreshDeals } from '../shared/deals';
import { removeUnusedGroups } from '../shared/prices';
import { runImporter } from '../shared/run-importer';
import { refreshSummaries } from '../shared/summaries';
import { BRANCH_WEBS } from './branch-stock';
import { checkAllBranches } from './branches-importer';

runImporter(async (db) => {
  await checkAllBranches(db, BRANCH_WEBS);
  await removeUnusedGroups(db);
  await refreshSummaries(db);
  await refreshDeals(db);
});
