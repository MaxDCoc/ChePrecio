// src/importers/online/vtex-price.spec.ts
import { readCondition, readPrice } from './vtex-price';

const PRICE = 100_000;

describe('readCondition', () => {
  it.each([
    [
      'PROMO-2do al 70% Max 24 unidades Combinable SEDAL-Reg-2-70',
      65_000,
      '2do al 70%',
    ],
    ['2do al 50%', 75_000, '2do al 50%'],
    ['2x1#271126-3JH-1', 50_000, '2x1'],
    ['Lleva 3 Pagá 2', 66_667, '3x2'],
    ['PROMO-4x2 Max 72 unidades Combinable CLIGHT-Reg-4-200', 50_000, '4x2'],
    ['2x$1750', 87_500, 'Llevando 2 unidades'],
    ['Llevando 3 a $900/u', 90_000, 'Llevando 3 unidades'],
    ['Llevando 3 a $900c/u', 90_000, 'Llevando 3 unidades'],
    ['PROMO-3x2 Mi Crf Max 24 unidades', 66_667, 'Socios de Mi Carrefour: 3x2'],
  ])('"%s"', (name, cents, text) => {
    expect(readCondition(name, PRICE)).toEqual({ cents, text });
  });

  it.each([
    '12 cuotas sin interés',
    'Sorteo Navidad',
    '1x1',
    'Llevando 2 a $5.000/u',
  ])('no promete nada con "%s"', (name) => {
    expect(readCondition(name, PRICE)).toBeNull();
  });
});

describe('readPrice', () => {
  const offer = { Price: 3640, ListPrice: 4550, AvailableQuantity: 5 };

  it('una rebaja común vale para cualquiera', () => {
    expect(readPrice([offer])).toMatchObject({
      listCents: 455_000,
      promo1Cents: 364_000,
      promo1Text: 'Oferta online',
      promo2Cents: null,
    });
  });

  it('el precio de los socios de Mi Carrefour no es el de todos', () => {
    const name = 'PROMO-20% Off Mi Crf Max 48 unidades -Reg-1-20';
    expect(
      readPrice([
        { ...offer, DiscountHighLight: [{ '<Name>k__BackingField': name }] },
      ]),
    ).toEqual({
      listCents: 455_000,
      promo1Cents: null,
      promo1Text: null,
      promo2Cents: 364_000,
      promo2Text: 'Socios de Mi Carrefour: 20% de descuento',
    });
  });

  it('la oferta por cantidad va aparte, sobre el precio ya rebajado', () => {
    expect(readPrice([{ ...offer, Teasers: [{ Name: '2x1' }] }])).toMatchObject(
      {
        promo1Cents: 364_000,
        promo2Cents: 182_000,
        promo2Text: '2x1',
      },
    );
  });

  it('sin stock no hay precio', () => {
    expect(readPrice([{ ...offer, AvailableQuantity: 0 }])).toBeNull();
  });
});
