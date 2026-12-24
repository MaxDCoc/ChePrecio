// src/importers/online/cencosud.spec.ts
import { applyPromos, type CencosudPromo, readPromo } from './cencosud';

const NOW = new Date('2026-12-24T12:00:00-03:00');

const promo = (
  code: string,
  categoryType: string,
  more: Partial<CencosudPromo> = {},
): CencosudPromo => ({
  code,
  categoryType,
  value: 0,
  start: '2026-12-16T00:01:00-03:00',
  end: '2026-12-29T23:59:00-03:00',
  days: {},
  ...more,
});

describe('readPromo', () => {
  const read = (one: CencosudPromo, cents = 1_000_000) =>
    readPromo(one, cents, NOW);

  it('lee las que bajan el precio de uno solo', () => {
    expect(read(promo('25%', 'percentual'))).toEqual({
      cents: 750_000,
      text: '25% de descuento',
      isDirect: true,
    });
    expect(read(promo('Oferta', 'fixed_price', { value: 5549 }))).toEqual({
      cents: 554_900,
      text: 'Oferta online',
      isDirect: true,
    });
  });

  it('lee las que piden llevar varios', () => {
    expect(read(promo('2x1', 'nxm'))).toMatchObject({
      cents: 500_000,
      isDirect: false,
    });
    expect(read(promo('2do al 70%', 'segundo_al'))).toMatchObject({
      cents: 650_000,
      isDirect: false,
    });
    expect(read(promo('Llevando 2', 'llevando_2', { value: 6799 }))).toEqual({
      cents: 679_900,
      text: 'Llevando 2 unidades',
      isDirect: false,
    });
  });

  it('no usa una vencida, una de algunos días ni una que no entiende', () => {
    const ended = { end: '2026-12-23T23:59:00-03:00' };
    const later = { start: '2026-12-26T00:00:00-03:00' };
    expect(read(promo('25%', 'percentual', ended))).toBeNull();
    expect(read(promo('25%', 'percentual', later))).toBeNull();
    expect(read(promo('25%', 'percentual', { days: { mon: 1 } }))).toBeNull();
    expect(read(promo('Sorpresa', 'otra_cosa'))).toBeNull();
  });

  it('no usa un precio de oferta que no es más bajo', () => {
    const dearer = promo('Oferta', 'fixed_price', { value: 20333 });
    expect(read(dearer)).toBeNull();
    expect(read(promo('Oferta', 'fixed_price'))).toBeNull();
  });
});

describe('applyPromos', () => {
  const apply = (everyone?: CencosudPromo, members?: CencosudPromo) =>
    applyPromos(1_000_000, everyone, members, NOW);

  it('sin promos deja el precio como está', () => {
    expect(apply()).toEqual({
      listCents: 1_000_000,
      promo1Cents: null,
      promo1Text: null,
      promo2Cents: null,
      promo2Text: null,
    });
  });

  it('guarda la de todos y, si es mejor, la de los socios', () => {
    const everyone = promo('20%', 'percentual');
    expect(apply(everyone, promo('30%', 'percentual'))).toMatchObject({
      promo1Cents: 800_000,
      promo2Cents: 700_000,
      promo2Text: 'Socios de Jumbo Prime: 30% de descuento',
    });
    expect(apply(everyone, promo('20%', 'percentual'))).toMatchObject({
      promo1Cents: 800_000,
      promo2Cents: null,
    });
  });

  it('entre dos con condición queda la mejor, y si empatan la de todos', () => {
    const half = promo('2x1', 'nxm');
    expect(apply(half, promo('2do al 80%', 'segundo_al'))).toMatchObject({
      promo1Cents: null,
      promo2Text: '2x1',
    });
    expect(apply(half, promo('4x2', 'nxm'))).toMatchObject({
      promo2Text: '2x1',
    });
    expect(apply(promo('3x2', 'nxm'), promo('4x2', 'nxm'))).toMatchObject({
      promo2Text: 'Socios de Jumbo Prime: 4x2',
    });
  });
});
