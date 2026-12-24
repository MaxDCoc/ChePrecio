// src/importers/shared/deals.ts
import type { Database } from './database';

// Vuelve a calcular las ofertas, con los resúmenes ya al día. Solo escribe lo
// que cambió.
//
// La rebaja se mide contra lo más bajo entre el precio de lista y lo que el
// producto sale normalmente: así no cuenta un "antes" inflado. Tiene que ser
// del 25% o más y ahorrar mil pesos o más. El producto se tiene que vender en
// muchos lugares, para saber cuánto sale de verdad, y tener foto y una
// categoría segura. A menos del 25% de lo normal está mal cargado.
export async function refreshDeals(db: Database): Promise<void> {
  await db.query(`
    WITH reduced AS (
      SELECT DISTINCT ON (r.product_id, r.group_id)
        r.product_id, r.group_id, r.final_cents AS cents,
        least(r.list_cents, s.usual_cents) AS was_cents
      FROM current_prices r
      JOIN product_summaries s ON s.product_id = r.product_id
      JOIN products p ON p.id = r.product_id
      WHERE s.places >= 20 AND p.image_url IS NOT NULL
        AND p.category_id IS NOT NULL AND NOT p.category_is_estimated
        AND r.final_cents >= s.usual_cents * 0.25
        AND r.final_cents <= least(r.list_cents, s.usual_cents) * 0.75
        AND least(r.list_cents, s.usual_cents) - r.final_cents >= 100000
      ORDER BY r.product_id, r.group_id, r.final_cents
    ), fresh AS (
      SELECT *, floor(100 - 100.0 * cents / was_cents)::smallint AS percent
      FROM reduced
    ), gone AS (
      DELETE FROM deals d WHERE NOT EXISTS (
        SELECT 1 FROM fresh f
        WHERE f.product_id = d.product_id AND f.group_id = d.group_id)
    )
    INSERT INTO deals AS d (product_id, group_id, cents, was_cents, percent)
    SELECT product_id, group_id, cents, was_cents, percent FROM fresh
    ON CONFLICT (product_id, group_id) DO UPDATE
      SET cents = excluded.cents, was_cents = excluded.was_cents,
        percent = excluded.percent
      WHERE (d.cents, d.was_cents) IS DISTINCT FROM
        (excluded.cents, excluded.was_cents)`);
}
