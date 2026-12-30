import { chooseStores, GROCERIES, ONLINE_STORES } from './stores';

const names = (options?: Parameters<typeof chooseStores>[0]) =>
  chooseStores(options).map((store) => store.name);

describe('chooseStores', () => {
  it('sin opciones van todas', () => {
    expect(chooseStores()).toEqual(ONLINE_STORES);
  });

  it('permite cargar solo una, o todas menos una', () => {
    expect(names({ solo: ['Frávega'] })).toEqual(['Frávega']);
    const others = names({ sin: ['Frávega'] });
    expect(others).toHaveLength(ONLINE_STORES.length - 1);
    expect(others).not.toContain('Frávega');
  });

  it('avisa si el nombre está mal escrito', () => {
    expect(() => chooseStores({ sin: ['Fravega'] })).toThrow('Fravega');
  });
});

describe('las secciones de supermercado', () => {
  it.each([
    'Carnes',
    'Carnicería',
    'Carnicería y Pescadería',
    'Pescados y Mariscos',
    'Rotiseria',
    'Pastas Frescas',
    'Quesos y Fiambres',
  ])('entra %s', (name) => expect(name).toMatch(GROCERIES));

  it.each(['Hogar y textil', 'Tiempo Libre', 'Automotor'])(
    'no entra %s',
    (name) => expect(name).not.toMatch(GROCERIES),
  );
});
