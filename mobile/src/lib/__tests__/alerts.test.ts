import type { ListedProduct } from '@/api/types';
import type { Favorite } from '@/hooks/useFavorites';
import {
  describeDrops,
  findDrops,
  findLog,
  isNew,
  keepTold,
  nextGoodMoment,
  type PriceLog,
  readMoney,
  recordPrices,
  tell,
} from '../alerts';

const CABA = { lat: -34.619, lng: -58.442, km: 5 };
const CORDOBA = { lat: -31.42, lng: -64.189, km: 5 };

const product = (id: string, cents: number | null): ListedProduct => ({
  id,
  cents: 1,
  name: `Producto ${id}`,
  brand: null,
  imageUrl: null,
  places: 1,
  here:
    cents === null ? null : { cents, chain: 'Coto', isOnline: true, km: null },
});
const favorite = (id: string, targetCents: number | null = null): Favorite => ({
  ...product(id, null),
  savedAt: '2026-12-01T00:00:00Z',
  targetCents,
});
const record = (
  logs: PriceLog[],
  day: string,
  prices: Record<string, number | null>,
  where = CABA,
) =>
  recordPrices(
    logs,
    where,
    Object.entries(prices).map(([id, cents]) => product(id, cents)),
    Object.keys(prices),
    day,
  );
const drops = (
  logs: PriceLog[],
  prices: Record<string, number | null>,
  favorites = Object.keys(prices).map((id) => favorite(id)),
) =>
  findDrops(
    favorites,
    Object.entries(prices).map(([id, cents]) => product(id, cents)),
    findLog(logs, CABA),
  );

describe('qué bajó', () => {
  it('compara con lo que salía en la zona, primero lo que más bajó', () => {
    const logs = record([], '2026-12-01', { 1: 1000, 2: 1000, 3: 1000 });
    const today = { 1: 900, 2: 600, 3: 990 };
    expect(
      drops(logs, today).map(({ id, percent, wasCents, cents }) => [
        id,
        percent,
        wasCents,
        cents,
      ]),
    ).toEqual([
      ['2', 40, 1000, 600],
      ['1', 10, 1000, 900],
    ]);
  });

  it('si subió, después se compara contra ese precio', () => {
    let logs = record([], '2026-12-01', { 1: 1000 });
    logs = record(logs, '2026-12-05', { 1: 1500 });
    expect(drops(logs, { 1: 1200 })).toMatchObject([
      { percent: 20, wasCents: 1500 },
    ]);
  });

  it('al mes de estar a ese precio deja de ser una rebaja', () => {
    let logs = record([], '2026-11-01', { 1: 1000 });
    logs = record(logs, '2026-11-30', { 1: 800 });
    expect(drops(logs, { 1: 800 })).toHaveLength(1);
    logs = record(logs, '2026-12-03', { 1: 800 });
    expect(drops(logs, { 1: 800 })).toHaveLength(0);
  });

  it('con un precio elegido, avisa recién cuando llega', () => {
    const logs = record([], '2026-12-01', { 1: 1000 });
    const wanted = [favorite('1', 700)];
    expect(drops(logs, { 1: 800 }, wanted)).toHaveLength(0);
    expect(drops(logs, { 1: 690 }, wanted)).toMatchObject([
      { isTarget: true, percent: 31 },
    ]);
  });

  it('si hoy no se vende en la zona no avisa, y no se olvida del precio', () => {
    let logs = record([], '2026-12-01', { 1: 1000 });
    logs = record(logs, '2026-12-02', { 1: null });
    expect(drops(logs, { 1: null })).toHaveLength(0);
    expect(drops(logs, { 1: 500 })).toHaveLength(1);
  });
});

describe('las zonas', () => {
  it('cada una tiene sus precios, y volver a la anterior no los pierde', () => {
    let logs = record([], '2026-12-01', { 1: 1000 });
    logs = record(logs, '2026-12-02', { 1: 500 }, CORDOBA);
    expect(findLog(logs, CORDOBA)?.prices[1].cents).toBe(500);
    // A unas cuadras sigue siendo la misma zona
    const nearby = { ...CABA, lat: CABA.lat + 0.01 };
    expect(findLog(logs, nearby)?.prices[1].cents).toBe(1000);
    // Con otra distancia entran otros locales
    expect(findLog(logs, { ...CABA, km: 10 })).toBeUndefined();
    const nowhere = { lat: null, lng: null, km: 5 };
    expect(findLog(logs, nowhere)).toBeUndefined();
    logs = record(logs, '2026-12-03', { 1: 300 }, nowhere as never);
    expect(findLog(logs, nowhere)?.prices[1].cents).toBe(300);
  });

  it('sin cambios no vuelve a guardar nada', () => {
    const logs = record([], '2026-12-01', { 1: 1000 });
    expect(record(logs, '2026-12-01', { 1: 1000 })).toBe(logs);
    // El que se saca de favoritos se va
    expect(record(logs, '2026-12-01', {})[0].prices).toEqual({});
  });
});

it('avisa una vez por precio, y otra si vuelve a bajar', () => {
  const logs = record([], '2026-12-01', { 1: 1000 });
  const first = drops(logs, { 1: 800 });
  let told = tell({}, first);
  expect(isNew(first[0], told)).toBe(false);
  expect(isNew(drops(logs, { 1: 700 })[0], told)).toBe(true);
  // Volvió a subir: lo olvida
  told = keepTold(told, drops(logs, { 1: 1000 }));
  expect(told).toEqual({});
  expect(isNew(first[0], told)).toBe(true);
});

it('el aviso dice cuánto y dónde', () => {
  const logs = record([], '2026-12-01', { 1: 500000, 2: 500000 });
  const text = (value: string) => value.replace(/\u00a0/g, ' ');
  const one = describeDrops(drops(logs, { 1: 400000 }));
  expect(text(one.title)).toBe('Bajó 20%: Producto 1');
  expect(text(one.body)).toBe('Ahora $ 4.000 en Coto. Antes salía $ 5.000.');
  expect(one.url).toBe('/producto/1');
  const two = describeDrops(drops(logs, { 1: 400000, 2: 300000 }));
  expect(two.title).toBe('Bajaron 2 de tus favoritos');
  expect(text(two.body)).toBe('Producto 2 a $ 3.000\nProducto 1 a $ 4.000');
  expect(two.url).toBe('/avisos');
});

it('de noche espera a la mañana', () => {
  expect(nextGoodMoment(new Date(2026, 11, 24, 15))).toBeNull();
  expect(nextGoodMoment(new Date(2026, 11, 24, 3))).toEqual(
    new Date(2026, 11, 24, 9),
  );
  expect(nextGoodMoment(new Date(2026, 11, 31, 23))).toEqual(
    new Date(2027, 0, 1, 9),
  );
});

it('lee un precio escrito de cualquier forma', () => {
  expect(readMoney('10.500')).toBe(1050000);
  expect(readMoney('$ 1500,50')).toBe(150000);
  expect(readMoney('')).toBeNull();
  expect(readMoney('0')).toBeNull();
});
