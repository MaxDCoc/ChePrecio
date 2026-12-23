import { DataSource } from 'typeorm';
import { getDatabaseStatus } from '../src/monitor/database-status';
import { createTestDatabase } from './test-database';

describe('Monitor de la base', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  beforeEach(async () => ({ db, destroy } = await createTestDatabase()));
  afterEach(() => destroy());

  async function addPrice() {
    await db.query(`
      INSERT INTO chains (name) VALUES ('Vea');
      INSERT INTO stores (chain_id, name) VALUES (1, 'Centro');
      INSERT INTO store_groups (fingerprint, store_ids)
        VALUES (gen_random_uuid(), '{1}');
      INSERT INTO products (name) VALUES ('Yerba');
      INSERT INTO sources (name, kind) VALUES ('SEPA', 'prices');
      INSERT INTO import_runs (source_id, data_date, status)
        VALUES (1, '2026-12-22', 'ok'), (1, '2026-12-23', 'failed');
      INSERT INTO prices (product_id, group_id, source_id, list_cents, valid_from)
        VALUES (1, 1, 1, 1000, '2026-12-22')`);
  }

  it('con precios está todo bien', async () => {
    await addPrice();
    expect(await getDatabaseStatus(db, '2026-12-23')).toMatchObject({
      prices: 1,
      lastImports: [{ source: 'SEPA', date: '2026-12-22' }],
      problems: [],
    });
  });

  it('avisa si no hay precios', async () => {
    const { problems } = await getDatabaseStatus(db);
    expect(problems).toEqual(['La base no tiene precios']);
  });

  it('avisa si se está llenando', async () => {
    await addPrice();
    const { problems } = await getDatabaseStatus(db, '2026-12-23', 1);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain('límite');
  });

  it('avisa si una fuente de precios dejó de actualizarse', async () => {
    await addPrice();
    const onTime = await getDatabaseStatus(db, '2026-12-29');
    expect(onTime.problems).toEqual([]);
    const late = await getDatabaseStatus(db, '2026-12-30');
    expect(late.problems).toEqual(['SEPA no se actualiza desde el 2026-12-22']);
  });

  it('la vida útil puede pasar meses sin novedades', async () => {
    await addPrice();
    await db.query(`UPDATE sources SET kind = 'lifespan'`);
    const { problems } = await getDatabaseStatus(db, '2027-03-01');
    expect(problems).toEqual([]);
  });
});
