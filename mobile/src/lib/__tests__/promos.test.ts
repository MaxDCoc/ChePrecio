import type { Offer, Promotion } from '@/api/types';
import {
  bestPromo,
  promoBenefit,
  promoIssuers,
  promoLimits,
  summarizeOffer,
  usefulPromos,
} from '../promos';

const promo = (changes: Partial<Promotion>): Promotion => ({
  id: '1',
  chainIds: [1],
  title: 'Promo',
  percentOff: 30,
  installments: null,
  interestFree: null,
  capCents: null,
  capPeriod: null,
  minCents: null,
  channel: 'both',
  url: null,
  issuers: ['Banco Nación'],
  ...changes,
});
const offer = (chainId: number, isOnline: boolean) =>
  ({ chainId, isOnline }) as Offer;

it('dice qué se gana', () => {
  expect(promoBenefit(promo({}))).toBe('30%');
  expect(
    promoBenefit(
      promo({ percentOff: null, installments: 6, interestFree: true }),
    ),
  ).toBe('6 cuotas sin interés');
  expect(promoBenefit(promo({ percentOff: null, installments: 6 }))).toBe(
    '6 cuotas',
  );
});

it('resume los bancos', () => {
  expect(promoIssuers(promo({ issuers: [] }))).toBe('medios de pago adheridos');
  expect(promoIssuers(promo({ issuers: ['A', 'B'] }))).toBe('A y B');
  expect(promoIssuers(promo({ issuers: ['A', 'B', 'C', 'D'] }))).toBe(
    'A, B y 2 más',
  );
});

it('avisa los topes y dónde vale', () => {
  const limits = promoLimits(
    promo({ capCents: 1_500_000, capPeriod: 'week', channel: 'store' }),
  );
  expect(limits?.replace(/\u00a0/g, ' ')).toBe(
    'Tope de $ 15.000 por semana, solo en sucursales',
  );
  expect(promoLimits(promo({}))).toBeNull();
});

it('no ofrece una promo de sucursal en una compra online, ni de otra cadena', () => {
  const store = promo({ id: 'sucursal', channel: 'store' });
  const both = promo({ id: 'todas', percentOff: 10 });
  const other = promo({ id: 'otra', chainIds: [2] });
  const all = [other, store, both];

  expect(bestPromo(all, offer(1, false))?.id).toBe('sucursal');
  expect(bestPromo(all, offer(1, true))?.id).toBe('todas');
  expect(bestPromo(all, offer(3, true))).toBeUndefined();
  expect(usefulPromos(all, [offer(1, true)]).map(({ id }) => id)).toEqual([
    'todas',
  ]);
});

it('junta la misma promo en varias cadenas', () => {
  const [one, ...rest] = usefulPromos(
    [promo({ id: 'a' }), promo({ id: 'b', chainIds: [2] })],
    [offer(1, true), offer(2, true)],
  );
  expect(one.chainIds).toEqual([1, 2]);
  expect(rest).toEqual([]);
});

describe('ofertas de las cadenas', () => {
  it.each([
    [
      '25% de descuento. 2DO AL 50% LINEA COC - Vigencia: Desde el 21/12/2026 hasta el 27/12/2026',
      'Segunda unidad al 50%, hasta el 27/12',
    ],
    [
      '33% de descuento. 3X2 VINOS EN BOTELLA - Vigencia: Desde el 21/12/2026 hasta el 27/12/2026',
      '3x2, hasta el 27/12',
    ],
    [
      'Llevando 2 paga $3250.00 c/u - Vigencia desde el 03/12/2026 al 03/01/2027 o hasta agotar stock',
      'Llevando 2 unidades, hasta el 3/1',
    ],
    [
      'Descuentazo 20% - Vigencia desde el 17/12/2026 al 27/12/2026',
      '20% de descuento, hasta el 27/12',
    ],
    ['Vigente hasta el 2026-12-23 hasta agotar stock', 'Oferta hasta el 23/12'],
    ['0% de descuento. Precio Promocional Exclusivo', 'Oferta'],
    ['50% 2da', 'Segunda unidad al 50%'],
    ['Oferta online', 'Oferta'],
    ['2x1', '2x1'],
    ['1 Pago 10%', '10% de descuento en un pago'],
  ])('%s', (text, summary) => {
    expect(summarizeOffer(text)).toBe(summary);
  });
});
