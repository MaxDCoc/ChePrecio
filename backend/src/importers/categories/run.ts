// src/importers/categories/run.ts
// Uso: npm run estimate:categories
// Deduce del nombre la categoría de los productos que ninguna tienda clasificó
import { runImporter } from '../shared/run-importer';
import { estimateCategories } from './estimate-categories';

runImporter(async (db) => {
  const { estimated, unknown, changed } = await estimateCategories(db);
  console.log(
    `${estimated} productos con categoría estimada (${changed} cambios), ` +
      `${unknown} sin categoría`,
  );
});
