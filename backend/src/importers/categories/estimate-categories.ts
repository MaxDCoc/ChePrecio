// src/importers/categories/estimate-categories.ts
import { type Database, select, sendRows } from '../shared/database';
import { CategoryModel, type Example } from './category-model';

interface SavedProduct {
  id: string;
  name: string;
  sepaName: string | null;
  brand: string | null;
  categoryId: number | null;
  category: string | null;
  isEstimated: boolean;
}

export interface EstimateResult {
  // Con la categoría deducida del nombre
  estimated: number;
  // Los que no quedaron claros: siguen sin categoría
  unknown: number;
  // Cuántos cambiaron con respecto a la vez anterior
  changed: number;
}

// Le pone categoría a los productos que ninguna tienda online clasificó.
// Cada vez se calculan todos de nuevo: con más productos clasificados, los
// errores se corrigen solos. Nunca toca una categoría segura.
export async function estimateCategories(
  db: Database,
): Promise<EstimateResult> {
  const products = await select<SavedProduct>(
    db,
    `SELECT p.id, p.name, p.sepa_name AS "sepaName", b.name AS brand,
       p.category_id AS "categoryId", c.name AS category,
       p.category_is_estimated AS "isEstimated"
     FROM products p
     LEFT JOIN brands b ON b.id = p.brand_id
     LEFT JOIN categories c ON c.id = p.category_id
     ORDER BY p.id`,
  );
  const isSure = (product: SavedProduct) =>
    product.category !== null && !product.isEstimated;
  const sure = products.filter(isSure);
  const model = new CategoryModel(sure.flatMap(toExamples));
  const idOf = new Map(
    sure.map((product) => [product.category, product.categoryId]),
  );

  const estimates = products
    .filter((product) => !isSure(product))
    .map((product) => ({
      ...product,
      newId: idOf.get(model.estimate(product)) ?? null,
    }));
  const changes = estimates.filter((one) => one.newId !== one.categoryId);
  await sendRows(
    db,
    changes,
    `UPDATE products p SET category_id = n.category_id,
       category_is_estimated = n.category_id IS NOT NULL, updated_at = now()
     FROM unnest($1::bigint[], $2::int[]) AS n (id, category_id)
     WHERE p.id = n.id AND (p.category_id IS NULL OR p.category_is_estimated)`,
    ({ id, newId }) => [id, newId],
  );
  const estimated = estimates.filter((one) => one.newId !== null).length;
  return {
    estimated,
    unknown: estimates.length - estimated,
    changed: changes.length,
  };
}

// Se aprende de los dos nombres: el de la tienda ("Galletitas Oreo 118 g") y
// el del SEPA ("GALL OREO X118"), que se parece más a los que hay que deducir
function toExamples(product: SavedProduct): Example[] {
  const { name, sepaName, brand } = product;
  const category = product.category as string;
  return [name, ...(sepaName ? [sepaName] : [])].map((one) => ({
    name: one,
    brand,
    category,
  }));
}
