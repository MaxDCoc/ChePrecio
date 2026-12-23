import { type CurrentPrice, diffPrices, type StorePrice } from './price-diff';

const tag = (listCents: number, promo1Cents: number | null = null) => ({
  listCents,
  promo1Cents,
  promo1Text: null,
  promo2Cents: null,
  promo2Text: null,
});
const now = (
  id: string,
  storeIds: number[],
  listCents: number,
): CurrentPrice => ({
  id,
  productId: '1',
  storeIds,
  validFrom: '2026-12-01',
  ...tag(listCents),
});
const incoming = (
  storeIds: number[],
  listCents: number,
  promo?: number,
): StorePrice => ({ productId: '1', storeIds, ...tag(listCents, promo) });

describe('diffPrices', () => {
  it('no hace nada si todo sigue igual, aunque cambie el orden', () => {
    expect(
      diffPrices([now('a', [1, 2], 100)], [incoming([2, 1], 100)]),
    ).toEqual({ close: [], regroup: [], history: [], add: [] });
  });

  it('si cambia una sucursal, el historial guarda solo esa', () => {
    const changes = diffPrices(
      [now('a', [1, 2, 3], 100)],
      [incoming([1, 2], 100), incoming([3], 120)],
    );
    expect(changes.close).toEqual([]);
    expect(changes.regroup).toEqual([{ id: 'a', storeIds: [1, 2] }]);
    expect(changes.history).toMatchObject([
      { storeIds: [3], listCents: 100, validFrom: '2026-12-01' },
    ]);
    expect(changes.add).toMatchObject([{ storeIds: [3], listCents: 120 }]);
  });

  it('si una sucursal se queda sin el producto, no es un cambio de precio', () => {
    const changes = diffPrices([now('a', [1, 2], 100)], [incoming([1], 100)]);
    expect(changes.regroup).toEqual([{ id: 'a', storeIds: [1] }]);
    expect(changes.history).toEqual([]);
  });

  it('una sucursal que se suma a un precio que ya existía no lo reinicia', () => {
    const changes = diffPrices(
      [now('a', [1, 2], 100), now('b', [3], 120)],
      [incoming([1, 2, 3], 100)],
    );
    expect(changes.regroup).toEqual([{ id: 'a', storeIds: [1, 2, 3] }]);
    expect(changes.close).toEqual(['b']);
    expect(changes.history).toEqual([]);
    expect(changes.add).toEqual([]);
  });

  it('si cambian todas, cierra la fila entera', () => {
    const changes = diffPrices(
      [now('a', [1, 2], 100)],
      [incoming([1, 2], 110)],
    );
    expect(changes.close).toEqual(['a']);
    expect(changes.add).toHaveLength(1);
    expect(changes.history).toEqual([]);
  });

  it('una promo nueva cuenta como cambio de precio', () => {
    const changes = diffPrices([now('a', [1], 100)], [incoming([1], 100, 80)]);
    expect(changes.close).toEqual(['a']);
    expect(changes.add).toMatchObject([{ promo1Cents: 80 }]);
  });

  it('soporta cientos de miles de precios nuevos', () => {
    const many = Array.from({ length: 300_000 }, (_, i) => ({
      ...incoming([1], 100),
      productId: String(i),
    }));
    expect(diffPrices([], many).add).toHaveLength(300_000);
  });

  it('un producto que ya no se vende se cierra', () => {
    expect(diffPrices([now('a', [1], 100)], []).close).toEqual(['a']);
  });
});
