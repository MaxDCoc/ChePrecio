// src/importers/brands/correct-brands.ts
import { type Database, select, sendRows } from '../shared/database';
import { type BrandedProduct, BrandVocabulary } from './brand-vocabulary';

export interface CorrectionResult {
  // Decían ser de otra marca
  corrected: number;
  // No tenían marca
  completed: number;
}

// Corrige la marca de los productos que duran: de ella salen los años de vida
// útil que se muestran. En los demás no cambia ninguna cuenta.
export async function correctBrands(db: Database): Promise<CorrectionResult> {
  const products = await select<BrandedProduct & { id: string }>(
    db,
    `SELECT p.id, p.name, p.brand_id AS "brandId", b.key AS brand,
       p.category_id AS "categoryId"
     FROM products p
     LEFT JOIN brands b ON b.id = p.brand_id
     WHERE p.category_id IN (SELECT category_id FROM lifespans)
     ORDER BY p.id`,
  );
  const vocabulary = new BrandVocabulary(products);
  const changes = products
    .map((product) => ({ ...product, newId: vocabulary.brandOf(product) }))
    .filter((product) => product.newId !== product.brandId);
  await sendRows(
    db,
    changes,
    `UPDATE products p SET brand_id = n.brand_id, updated_at = now()
     FROM unnest($1::bigint[], $2::int[]) AS n (id, brand_id)
     WHERE p.id = n.id`,
    ({ id, newId }) => [id, newId],
  );
  const completed = changes.filter((one) => one.brandId === null).length;
  return { corrected: changes.length - completed, completed };
}
