import { DataSource } from 'typeorm';
import { parsePromoPage } from '../src/importers/modo/modo-page';
import { type Promo, savePromos } from '../src/importers/shared/promos';
import { modoPage } from './modo-fixture';
import { createTestDatabase } from './test-database';

const MODO = { name: 'MODO', url: 'https://modo' };

describe('Guardado de promos', () => {
  let db: DataSource;
  let destroy: () => Promise<void>;
  beforeEach(async () => {
    ({ db, destroy } = await createTestDatabase());
    await db.query(
      `INSERT INTO chains (name) VALUES ('Changomas'), ('HiperChangomas'), ('Vea')`,
    );
  });
  afterEach(() => destroy());

  const promo = (...args: Parameters<typeof modoPage>) =>
    parsePromoPage(modoPage(...args)) as Promo;
  const saved = () =>
    db.query<Record<string, unknown>[]>(
      `SELECT p.title, p.percent_off::float AS percent, p.valid_to::text AS "to",
         (SELECT array_agg(c.name ORDER BY c.name) FROM promotion_chains pc
          JOIN chains c ON c.id = pc.chain_id WHERE pc.promotion_id = p.id) AS chains,
         (SELECT count(*)::int FROM promotion_payment_methods m
          WHERE m.promotion_id = p.id) AS cards
       FROM promotions p ORDER BY p.id`,
    );

  it('guarda la promo con sus cadenas y tarjetas, y se puede repetir', async () => {
    await savePromos(db, MODO, [promo()], '2026-12-23');
    await savePromos(db, MODO, [promo()], '2026-12-23');
    expect(await saved()).toEqual([
      {
        title: 'ChangoMás: 20% de reintegro',
        percent: 20,
        to: '2026-12-31',
        chains: ['Changomas', 'HiperChangomas'],
        cards: 3,
      },
    ]);
  });

  it('guarda para quién es, y lo saca si deja de decirlo', async () => {
    const audience = () => db.query('SELECT audience FROM promotions');
    const terms = 'Exclusivo cartera Payroll.';
    await savePromos(db, MODO, [{ ...promo(), terms }], '2026-12-23');
    expect(await audience()).toEqual([{ audience: 'si cobrás el sueldo ahí' }]);
    await savePromos(db, MODO, [{ ...promo(), terms: null }], '2026-12-23');
    expect(await audience()).toEqual([{ audience: null }]);
  });

  it('saltea comercios que no tenemos y avisa cuáles', async () => {
    const result = await savePromos(
      db,
      MODO,
      [promo({ rows: ['Supermercado Giro', '20% de reintegro'] })],
      '2026-12-23',
    );
    expect(result).toMatchObject({
      saved: 0,
      skippedMerchants: ['Supermercado Giro'],
    });
  });

  it('guarda sin cadena las que valen en muchos comercios', async () => {
    await savePromos(
      db,
      MODO,
      [promo({ rows: ['Supermercados adheridos', '20% de reintegro'] })],
      '2026-12-23',
    );
    expect(await saved()).toMatchObject([{ chains: null, cards: 3 }]);
  });

  it('cierra la que terminó antes de tiempo', async () => {
    await savePromos(db, MODO, [promo()], '2026-12-20');
    const finished = promo({
      promotion: { calculated_status: 'finished_for_product' },
    });
    await savePromos(db, MODO, [finished], '2026-12-23');
    expect(await saved()).toMatchObject([{ to: '2026-12-22' }]);
  });
});
