// src/importers/shared/summaries.ts
import type { Database } from './database';

// Vuelve a calcular el resumen de cada producto. Solo escribe lo que cambió.
// Con menos de tres precios no hay forma de saber cuál está mal cargado.
// Sin una lista de productos, los calcula todos.
export async function refreshSummaries(
  db: Database,
  productIds: string[] | null = null,
): Promise<void> {
  await db.query(
    `
    WITH usual AS (
      SELECT product_id, count(*) AS prices,
        percentile_disc(0.5) WITHIN GROUP (ORDER BY final_cents) AS cents
      FROM current_prices
      WHERE $1::bigint[] IS NULL OR product_id = ANY ($1::bigint[])
      GROUP BY product_id
    ), fresh AS (
      SELECT r.product_id, sum(cardinality(g.store_ids)) AS places,
        min(r.final_cents) FILTER
          (WHERE u.prices < 3 OR r.final_cents >= u.cents * 0.25) AS cents,
        min(u.cents) AS usual_cents
      FROM current_prices r
      JOIN usual u ON u.product_id = r.product_id
      JOIN store_groups g ON g.id = r.group_id
      GROUP BY r.product_id
    ), gone AS (
      DELETE FROM product_summaries s
      WHERE ($1::bigint[] IS NULL OR s.product_id = ANY ($1::bigint[]))
        AND NOT EXISTS (
          SELECT 1 FROM fresh f WHERE f.product_id = s.product_id)
    )
    INSERT INTO product_summaries AS s (product_id, places, cents, usual_cents)
    SELECT product_id, places, cents, usual_cents FROM fresh
    ON CONFLICT (product_id) DO UPDATE
      SET places = excluded.places, cents = excluded.cents,
        usual_cents = excluded.usual_cents
      WHERE (s.places, s.cents, s.usual_cents) IS DISTINCT FROM
        (excluded.places, excluded.cents, excluded.usual_cents)`,
    [productIds],
  );
}
