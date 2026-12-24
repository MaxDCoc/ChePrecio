// src/importers/brands/run.ts
// Uso: npm run correct:brands
// Corrige las marcas que la tienda cargó mal, según lo que dice el nombre
import { runImporter } from '../shared/run-importer';
import { correctBrands } from './correct-brands';

runImporter(async (db) => {
  const { corrected, completed } = await correctBrands(db);
  console.log(`${corrected} marcas corregidas, ${completed} completadas`);
});
