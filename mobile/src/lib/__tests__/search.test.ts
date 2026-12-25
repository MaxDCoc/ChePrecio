import {
  countFilters,
  describePrice,
  isEmptySearch,
  NO_FILTERS,
  priceRanges,
  readFilters,
  toAddress,
  toggleAll,
  toParams,
} from '../search';

describe('búsqueda avanzada', () => {
  it('la dirección guarda todo lo elegido', () => {
    const filters = {
      ...NO_FILTERS,
      text: 'leche',
      department: 'frescos' as const,
      brands: [3, 9],
      chains: [1, 2],
      stores: [77],
      where: 'near' as const,
      onlyOffers: true,
      max: 250_000,
      sort: 'discount' as const,
    };
    const address = toAddress(filters);
    expect(address).toMatchObject({ marcas: '3,9', hasta: '2500' });
    expect(readFilters(address)).toEqual(filters);
    expect(countFilters(filters)).toBe(7);
    expect(toParams(filters).stores).toBe('77');
  });

  it('una dirección mal escrita no rompe nada', () => {
    const filters = readFilters({
      rubro: 'inventado',
      marcas: '1,x,-3',
      desde: 'mucho',
      orden: 'raro',
    });
    expect(filters).toEqual({ ...NO_FILTERS, brands: [1] });
  });

  it('sin nada elegido no busca', () => {
    expect(isEmptySearch({ ...NO_FILTERS, text: 'l' })).toBe(true);
    expect(isEmptySearch({ ...NO_FILTERS, onlyOffers: true })).toBe(false);
    expect(toParams({ ...NO_FILTERS, text: 'l' }).search).toBeUndefined();
  });

  it('un local son varias cadenas: se eligen y se sacan juntas', () => {
    expect(toggleAll([7], [1, 2])).toEqual([7, 1, 2]);
    expect(toggleAll([7, 1, 2], [1, 2])).toEqual([7]);
  });

  it('propone precios redondos', () => {
    const plain = (text: string) => text.replace(/\u00a0/g, ' ');
    expect(
      priceRanges([269_000, 772_900]).map(({ label }) => plain(label)),
    ).toEqual(['Hasta $ 2.700', '$ 2.700 a $ 7.700', 'Más de $ 7.700']);
    expect(priceRanges([])).toEqual([]);
    expect(priceRanges([100_000, 100_100])).toEqual([]);
    expect(plain(describePrice({ min: 100_000, max: null }))).toBe(
      'Desde $ 1.000',
    );
  });
});
