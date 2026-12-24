import { DataSource } from 'typeorm';
import { correctBrands } from '../src/importers/brands/correct-brands';
import { createTestDatabase } from './test-database';

describe('Marcas mal cargadas', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;

  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO categories (id, name, kind) OVERRIDING SYSTEM VALUE VALUES
        (1, 'Televisor', 'durable'), (2, 'Yerba', 'consumable');
      INSERT INTO sources (id, name, kind) OVERRIDING SYSTEM VALUE
        VALUES (90, 'Estudio', 'lifespan');
      INSERT INTO lifespans (category_id, source_id, years) VALUES (1, 90, 8);
      INSERT INTO brands (id, name, key) OVERRIDING SYSTEM VALUE VALUES
        (1, 'TCL', 'tcl'), (2, 'Suka', 'suka'), (3, 'Amanda', 'amanda');
      INSERT INTO products (name, category_id, brand_id)
      SELECT 'Smart TV TCL ' || n, 1, 1 FROM generate_series(1, 3) n
      UNION ALL SELECT 'Yerba Amanda ' || n, 2, 3 FROM generate_series(1, 3) n;
      INSERT INTO products (name, category_id, brand_id) VALUES
        ('Televisor TCL mal', 1, 2), ('Televisor TCL sin marca', 1, NULL),
        ('Yerba Amanda mal', 2, 2);
    `);
  });
  afterEach(() => destroy());

  const brands = () =>
    db.query<Record<string, unknown>[]>(
      `SELECT p.name, b.name AS brand FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       WHERE p.name ~ 'marca|mal' ORDER BY p.name`,
    );

  it('corrige y completa solo los productos que duran', async () => {
    expect(await correctBrands(db)).toEqual({ corrected: 1, completed: 1 });
    expect(await brands()).toEqual([
      { name: 'Televisor TCL mal', brand: 'TCL' },
      { name: 'Televisor TCL sin marca', brand: 'TCL' },
      { name: 'Yerba Amanda mal', brand: 'Suka' },
    ]);
  });

  it('repetirlo no cambia nada', async () => {
    await correctBrands(db);
    expect(await correctBrands(db)).toEqual({ corrected: 0, completed: 0 });
  });
});
