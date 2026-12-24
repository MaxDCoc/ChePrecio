// src/importers/store-promos/store-promo.spec.ts
import { type RawStorePromo, readStorePromo } from './store-promo';
import { CARREFOUR, CHANGOMAS } from './store-promos-importer';

const TODAY = '2026-12-24';

const raw = (changes: Partial<RawStorePromo> = {}): RawStorePromo => ({
  id: 'a1',
  title: 'Presencial y online ¡SIN TOPE!',
  sub_title: 'Promoción exclusiva para socios de MasClub.',
  discount_percentage: 15,
  discounts_amount_installments: null,
  img_card: 'Masclub_Changopng.png',
  active: true,
  active_from: '2026-12-01T00:00:00+00:00',
  active_to: '2027-01-01T00:00:00+00:00',
  validText: 'Todos los Miércoles y Jueves',
  legal: null,
  isMasClub: true,
  express: true,
  wednesday: true,
  thursday: true,
  ...changes,
});
const read = (changes?: Partial<RawStorePromo>) =>
  readStorePromo(raw(changes), CHANGOMAS, TODAY);

describe('promos de las tiendas', () => {
  it('lee el descuento de los socios de un club', () => {
    expect(read()).toMatchObject([
      {
        id: 'a1',
        merchant: 'Changomas',
        channel: 'both',
        title: 'MasClub: 15% de descuento. Presencial y online ¡SIN TOPE!',
        percentOff: 15,
        weekdays: [3, 4],
        validFrom: '2026-12-01',
        validTo: '2026-12-31',
        issuers: ['MasClub'],
        cards: [{ network: null, kind: 'club' }],
      },
    ]);
  });

  it('lee el banco, las tarjetas y el tope', () => {
    const [promo] = read({
      isMasClub: false,
      title: 'Con tarjetas de crédito y débito MasterCard',
      sub_title: 'Tope: $15.000 semanal. Mínimo de compra: $50.000. (Y)*',
      img_card: 'Logo Card - MODO_ICBC.png',
    });
    expect(promo).toMatchObject({
      issuers: ['ICBC'],
      cards: [
        { network: 'Mastercard', kind: 'credit' },
        { network: 'Mastercard', kind: 'debit' },
      ],
      capCents: 1_500_000,
      capPeriod: 'week',
      minCents: 5_000_000,
    });
  });

  it('entiende el formato de Carrefour, con todo escrito como texto', () => {
    const promos = readStorePromo(
      raw({
        isMasClub: undefined,
        title: '15% de descuento con Club La Nación. ¡Sin Tope!',
        sub_title: 'null',
        discount_percentage: '15',
        discounts_amount_installments: 'null',
        img_card: 'club_lanacion - 1.webp',
        active: 'true',
        validText: 'Lunes de Diciembre',
        hyper: 'true',
        market: 'true',
        express: 'false',
        ecommerce: 'true',
        monday: 'true',
        wednesday: 'false',
        thursday: 'false',
      }),
      CARREFOUR,
      TODAY,
    );
    expect(promos).toMatchObject([
      {
        merchant: 'Carrefour hiper market',
        channel: 'both',
        title: '15% de descuento con Club La Nación. ¡Sin Tope!',
        installments: null,
        weekdays: [1],
        issuers: ['Club La Nación'],
      },
    ]);
  });

  it('le cree al título antes que al dibujo', () => {
    const [promo] = read({
      isMasClub: false,
      title: '25% de descuento con Banco Provincia. ¡Sin tope!',
      sub_title: 'Jubilados: tope de $5.000',
      img_card: 'Cuenta_dni.png',
    });
    expect(promo).toMatchObject({
      issuers: ['Banco Provincia'],
      capCents: null,
    });
  });

  it.each([
    ['MIÉRCOLES 9, 16, 23 Y 30 DE DICIEMBRE', [['2026-12-30', '2026-12-30']]],
    ['Lunes 21 y Lunes 28 de Diciembre', [['2026-12-28', '2026-12-28']]],
    ['Miércoles 23 y 30 Diciembre', [['2026-12-30', '2026-12-30']]],
    ['DEL 21 AL 31 DE DICIEMBRE', [['2026-12-21', '2026-12-31']]],
    ['Viernes 27 de noviembre', []],
  ])('"%s" vale solo esas fechas', (validText, expected) => {
    const promos = read({ validText });
    expect(promos.map((promo) => [promo.validFrom, promo.validTo])).toEqual(
      expected,
    );
  });

  it.each([
    ['apagada', { active: false }],
    ['vencida', { active_to: '2026-12-01T00:00:00+00:00' }],
    ['de MasGo', { validText: 'Todos los jueves en MasGO' }],
    [
      'de unas pocas provincias',
      { sub_title: 'Válido en las provincias de Salta y Jujuy' },
    ],
    [
      'para empleados públicos',
      { isMasClub: false, title: 'Si sos empleado/a público' },
    ],
    [
      'sin saber de quién es',
      { isMasClub: false, img_card: 'x.png', sub_title: '' },
    ],
  ])('no toma una promo %s', (_, changes) => {
    expect(read(changes)).toEqual([]);
  });
});
