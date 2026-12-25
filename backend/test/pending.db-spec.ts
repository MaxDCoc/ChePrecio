import type { DataSource } from 'typeorm';
import { findPending } from '../src/importers/pending/pending';
import { createTestDatabase } from './test-database';

const SOURCES = ['SEPA', 'Coto Digital', 'Naldo'];

describe('Qué falta cargar', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  beforeAll(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(`
      INSERT INTO sources (name, kind) VALUES
        ('SEPA', 'prices'), ('Coto Digital', 'prices'), ('Naldo', 'prices');
      INSERT INTO chains (name) VALUES ('Vea'), ('Disco')`);
  });
  afterAll(() => destroy());
  beforeEach(() => db.query('DELETE FROM import_runs'));

  // Una carga que terminó hace tantas horas
  let day = 0;
  const addRun = (
    source: string,
    status: string,
    hoursAgo: number,
    chain: string | null = null,
  ) =>
    db.query(
      `INSERT INTO import_runs
         (source_id, chain_id, data_date, status, started_at, finished_at)
       SELECT s.id, (SELECT id FROM chains WHERE name = $5),
         '2026-01-01'::date + $4::int, $2, at,
         CASE WHEN $2 <> 'running' THEN at END
       FROM sources s, (SELECT now() - make_interval(hours => $3) AS at) t
       WHERE s.name = $1`,
      [source, status, hoursAgo, day++, chain],
    );

  it('si hoy se cargó todo, nada', async () => {
    for (const source of SOURCES) await addRun(source, 'ok', 5);
    expect(await findPending(db, SOURCES)).toEqual([]);
  });

  it('la que falló, y la que no dejó ni el registro', async () => {
    await addRun('SEPA', 'ok', 24, 'Vea');
    await addRun('Coto Digital', 'ok', 24);
    await addRun('Coto Digital', 'failed', 5);
    await addRun('Naldo', 'ok', 5);
    expect(await findPending(db, SOURCES)).toEqual(['SEPA', 'Coto Digital']);
  });

  it('la que falló y después anduvo, no', async () => {
    await addRun('Coto Digital', 'failed', 5);
    await addRun('Coto Digital', 'ok', 2);
    expect(await findPending(db, ['Coto Digital'])).toEqual([]);
  });

  it('el SEPA, si le faltó una sola cadena o se cortó en el medio', async () => {
    await addRun('SEPA', 'ok', 5, 'Vea');
    expect(await findPending(db, ['SEPA'])).toEqual([]);
    await addRun('SEPA', 'failed', 5, 'Disco');
    expect(await findPending(db, ['SEPA'])).toEqual(['SEPA']);
    await db.query(`UPDATE import_runs SET status = 'running',
      finished_at = NULL WHERE status = 'failed'`);
    expect(await findPending(db, ['SEPA'])).toEqual(['SEPA']);
    await addRun('SEPA', 'ok', 1, 'Disco');
    expect(await findPending(db, ['SEPA'])).toEqual([]);
  });
});
