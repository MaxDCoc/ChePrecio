import { modoPage } from '../../../test/modo-fixture';
import { findPromoChains, isForAnyStore } from '../shared/promo-chains';
import { parsePromoPage } from './modo-page';
import { isWorthReading } from './modo-slugs';

describe('promos de MODO', () => {
  it('lee una promo completa', () => {
    expect(parsePromoPage(modoPage())).toEqual({
      id: 'promo-1',
      url: 'https://www.modo.com.ar/promos/changomas-noviembre26',
      finished: false,
      merchant: 'ChangoMás',
      title: 'ChangoMás: 20% de reintegro',
      percentOff: 20,
      installments: null,
      capCents: 2_500_000,
      capPeriod: 'month',
      minCents: 7_500_000,
      weekdays: [1, 6],
      channel: 'both',
      validFrom: '2026-11-01',
      validTo: '2026-12-31',
      issuers: ['MODO'],
      cards: [
        { network: 'Visa', kind: 'credit' },
        { network: 'Mastercard', kind: 'credit' },
        { network: 'Visa', kind: 'debit' },
      ],
      terms: 'Pagá con MODO\n\nTope de $25.000 por mes, año 2026',
    });
  });

  it('encuentra el banco en el nombre de la promo', () => {
    const issuersOf = (short_description: string) =>
      parsePromoPage(modoPage({ promotion: { short_description } }))?.issuers;
    expect(issuersOf('2612-BNA-U7021-Farmacity-20off')).toEqual([
      'Banco Nación',
    ]);
    expect(issuersOf('2610-GP-Fravega-Online-12csi')).toContain(
      'Banco Santa Fe',
    );
  });

  it('las cuotas cuentan solo si son sin interés', () => {
    const promo = parsePromoPage(
      modoPage({
        rows: ['Frávega', 'Hasta 12 cuotas sin interés'],
        rules: {
          installments: [
            { type: 'sin_interes', number: 12 },
            { type: 'con_interes', number: 24 },
          ],
        },
      }),
    );
    expect(promo).toMatchObject({ percentOff: null, installments: 12 });
  });

  it('sin tope ni mínimo quedan vacíos', () => {
    const promo = parsePromoPage(
      modoPage({
        rules: { min_amount: 0, cap_amount_period: 0, cap_period: '' },
      }),
    );
    expect(promo).toMatchObject({
      minCents: null,
      capCents: null,
      capPeriod: null,
    });
  });

  it('una página sin promo no rompe nada', () => {
    expect(parsePromoPage('<html>No existe</html>')).toBeNull();
  });

  it.each([
    ['DIA', ['Día']],
    ['Supermercado Dia', ['Día']],
    ['Grupo Farmacity', ['Farmacity', 'Simplicity']],
    [
      'Carrefour Hiper, Market y Express',
      ['Carrefour Hipermercado', 'Carrefour Market', 'Carrefour Express'],
    ],
    ['LIBRERIA JUMBO', []],
    ['Mediodía', []],
  ])('cadenas de "%s"', (merchant, chains) => {
    expect(findPromoChains(merchant)).toEqual(chains);
  });

  it('distingue las promos generales de las de un comercio', () => {
    expect(isForAnyStore('Supermercados adheridos')).toBe(true);
    expect(isForAnyStore('SUPERMERCADOS')).toBe(true);
    expect(isForAnyStore('Supermercado Giro')).toBe(false);
  });

  it('mira solo las promos de nuestras cadenas y de los últimos meses', () => {
    const today = new Date('2026-12-23T12:00:00Z');
    const read = (slug: string) => isWorthReading(slug, today);
    expect(read('carrefour-dic26')).toBe(true);
    expect(read('2612-macro-coto-12csi')).toBe(true);
    expect(read('carrefour-dic25')).toBe(false);
    expect(read('2504-macro-coto-12csi')).toBe(false);
    expect(read('cine-dic26')).toBe(false);
  });
});
