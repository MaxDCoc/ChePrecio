// src/importers/shared/categories.ts
import { type Database, select } from './database';

// Devuelve el id de cada categoría; crea las que falten
export async function saveCategories(
  db: Database,
  names: string[],
  kind: 'consumable' | 'durable',
): Promise<Map<string, number>> {
  const unique = [...new Set(names)];
  await db.query(
    `INSERT INTO categories (name, kind) SELECT unnest($1::text[]), $2
     ON CONFLICT (name) DO NOTHING`,
    [unique, kind],
  );
  const rows = await select<{ id: number; name: string }>(
    db,
    'SELECT id, name FROM categories WHERE name = ANY ($1)',
    [unique],
  );
  return new Map(rows.map((row) => [row.name, row.id]));
}
