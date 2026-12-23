import { DataSource } from 'typeorm';
import { estimateCategories } from '../src/importers/categories/estimate-categories';
import { createTestDatabase } from './test-database';

describe('Categorías estimadas', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;

  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO categories (id, name, kind) OVERRIDING SYSTEM VALUE VALUES
        (1, 'Yerba', 'consumable'), (2, 'Galletitas', 'consumable');
      INSERT INTO products (name, sepa_name, category_id)
      SELECT 'Yerba Mate Marca ' || n, NULL, 1 FROM generate_series(1, 5) n
      UNION ALL
      SELECT 'Galletitas Surtidas ' || n, 'GALL SURT ' || n, 2
      FROM generate_series(1, 5) n;
      INSERT INTO products (name) VALUES
        ('YERBA AMANDA'), ('GALL TERRABUSI'), ('PORTARRETRATO');
    `);
  });
  afterEach(() => destroy());

  const estimated = () =>
    db.query<Record<string, unknown>[]>(
      `SELECT p.name, c.name AS category
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.category_is_estimated ORDER BY p.name`,
    );

  it('marca las que deduce y deja vacías las que no están claras', async () => {
    expect(await estimateCategories(db)).toEqual({
      estimated: 2,
      unknown: 1,
      changed: 2,
    });
    expect(await estimated()).toEqual([
      { name: 'GALL TERRABUSI', category: 'Galletitas' },
      { name: 'YERBA AMANDA', category: 'Yerba' },
    ]);
  });

  it('repetirlo no cambia nada', async () => {
    await estimateCategories(db);
    expect(await estimateCategories(db)).toMatchObject({ changed: 0 });
  });

  it('no aprende de lo que estimó, y corrige lo que ya no se sostiene', async () => {
    await db.query(
      `UPDATE products SET category_id = 1, category_is_estimated = true
       WHERE name = 'PORTARRETRATO'`,
    );
    expect(await estimateCategories(db)).toMatchObject({ unknown: 1 });
    expect(await estimated()).not.toContainEqual(
      expect.objectContaining({ name: 'PORTARRETRATO' }),
    );
  });

  it('no toca las categorías seguras', async () => {
    await db.query(
      `UPDATE products SET category_id = 2 WHERE name = 'YERBA AMANDA'`,
    );
    await estimateCategories(db);
    expect(await estimated()).toEqual([
      { name: 'GALL TERRABUSI', category: 'Galletitas' },
    ]);
  });
});
