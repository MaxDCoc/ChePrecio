// src/catalog/promotions.spec.ts
import type { Promotion } from './catalog.types';
import { issuerKind, removeRepeated } from './promotions';

const promotion = (
  id: string,
  changes: Partial<Promotion> = {},
): Promotion => ({
  id,
  chainIds: [1, 2],
  title: '',
  percentOff: 20,
  installments: null,
  interestFree: null,
  capCents: null,
  capPeriod: null,
  minCents: null,
  channel: 'both',
  url: null,
  audience: null,
  issuers: ['ICBC'],
  ...changes,
});
const ids = (...promotions: Promotion[]) =>
  removeRepeated(promotions).map(({ id }) => id);

describe('removeRepeated', () => {
  it('deja una sola de la misma promo publicada en dos páginas', () => {
    const inBank = promotion('banco', { issuers: ['ICBC', 'Banco Galicia'] });
    expect(ids(inBank, promotion('súper', { chainIds: [2, 3] }))).toEqual([
      'banco',
    ]);
  });

  it('no junta promos distintas', () => {
    const others = [
      promotion('otro porcentaje', { percentOff: 30 }),
      promotion('otro banco', { issuers: ['Banco Comafi'] }),
      promotion('otra cadena', { chainIds: [9] }),
      promotion('cuotas', { percentOff: null, installments: 3 }),
      promotion('solo para algunos', { audience: 'jubilados' }),
    ];
    expect(ids(promotion('original'), ...others)).toHaveLength(6);
  });
});

describe('issuerKind', () => {
  it.each([
    ['ICBC', ['credit', 'debit'], 'bank'],
    ['Cuenta DNI', ['credit', 'wallet'], 'wallet'],
    ['MODO', ['credit'], 'wallet'],
    ['MasClub', ['club'], 'club'],
  ])('%s es %s → %s', (name, kinds, expected) => {
    expect(issuerKind({ name, kinds })).toBe(expected);
  });
});
