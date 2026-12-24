import type { Offer, Promotion, ShopBrand } from '@/api/types';
import {
  bestForMe,
  bestPromo,
  priceForMe,
  promoAudience,
  promoBenefit,
  promoIssuers,
  promoLimits,
  promosInZone,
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
  audience: null,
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

it('no promete un descuento que es solo para algunos', () => {
  const salary = promo({ audience: 'si cobrás el sueldo ahí' });
  const everyone = promo({ id: '2', percentOff: 20 });
  const at = { ...offer(1, false), cents: 100_000 };
  const mine = new Set(['Banco Nación']);
  expect(promoAudience(salary)).toBe('Solo si cobrás el sueldo ahí');
  expect(promoAudience(everyone)).toBeNull();
  expect(priceForMe(at, [salary], mine)).toBeNull();
  expect(priceForMe(at, [salary, everyone], mine)?.cents).toBe(80_000);
  expect(bestPromo([salary, everyone], at)?.id).toBe('2');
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

it('deja solo las promos de los locales de la zona', () => {
  const at = (id: string, shops: string[]) => ({ ...promo({ id }), shops });
  const bank = (issuer: string, ...promotions: ReturnType<typeof at>[]) => ({
    issuer,
    kind: 'bank' as const,
    promotions,
  });
  const shops = [{ name: 'Vea' }, { name: 'Coto' }] as ShopBrand[];
  const found = promosInZone(
    [
      bank('Macro', at('a', ['Vea', 'Toledo']), at('b', ['Toledo'])),
      bank('Santander', at('c', ['Cordiez'])),
    ],
    shops,
  );
  expect(found).toEqual([bank('Macro', at('a', ['Vea']))]);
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

describe('lo que termino pagando', () => {
  const at = (changes: Partial<Offer> = {}) =>
    ({
      chainId: 1,
      isOnline: false,
      cents: 100_000,
      offerCents: null,
      club: null,
      ...changes,
    }) as Offer;
  const mine = new Set(['Banco Nación', 'Mi Carrefour']);

  it('usa el mejor descuento de lo que tengo', () => {
    const promos = [
      promo({ percentOff: 50, issuers: ['Banco Galicia'] }),
      promo({ percentOff: 30 }),
      promo({ percentOff: 10 }),
    ];
    expect(priceForMe(at(), promos, mine)).toEqual({
      cents: 70_000,
      issuer: 'Banco Nación',
    });
    expect(priceForMe(at(), promos, new Set())).toBeNull();
  });

  it('respeta el tope y la compra mínima', () => {
    expect(priceForMe(at(), [promo({ capCents: 10_000 })], mine)?.cents).toBe(
      90_000,
    );
    expect(priceForMe(at(), [promo({ minCents: 200_000 })], mine)).toBeNull();
  });

  it('cuenta el precio de socio solo si soy del club', () => {
    const carrefour = at({ club: 'Mi Carrefour', offerCents: 60_000 });
    expect(priceForMe(carrefour, [promo({})], mine)).toEqual({
      cents: 60_000,
      issuer: 'Mi Carrefour',
    });
    expect(priceForMe(carrefour, [], new Set())).toBeNull();
    // Con condición y sin club ("2do al 50%") no baja el precio de uno solo
    expect(priceForMe(at({ offerCents: 60_000 }), [], mine)).toBeNull();
  });

  it('elige el lugar donde más me conviene, aunque no sea el más barato', () => {
    const cheap = at({ chainId: 2, cents: 95_000 });
    const mineToo = at({ chainId: 1, cents: 100_000 });
    expect(bestForMe([cheap, mineToo], [promo({})], mine)).toMatchObject({
      cents: 70_000,
      offer: { chainId: 1 },
    });
    // Un descuento que no le gana al más barato no se ofrece
    expect(
      bestForMe([cheap, mineToo], [promo({ percentOff: 5 })], mine),
    ).toBeNull();
  });
});
