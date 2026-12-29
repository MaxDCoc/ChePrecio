import { DAILY_SOURCES, isSerious, toCommands } from './pending';

describe('isSerious', () => {
  it('unas pocas tiendas cerradas, no', () => {
    expect(isSerious([])).toBe(false);
    expect(isSerious(['Toledo Digital'])).toBe(false);
    expect(isSerious(['Toledo Digital', 'Naldo', 'Cuenta DNI'])).toBe(false);
  });

  it('el SEPA solo, sí', () => {
    expect(isSerious(['SEPA'])).toBe(true);
  });

  it('muchas juntas, sí', () => {
    expect(isSerious(['Toledo Digital', 'Naldo', 'Cordiez', 'Josimar'])).toBe(
      true,
    );
  });
});

describe('toCommands', () => {
  it('si no falta nada, no corre nada', () => {
    expect(toCommands([])).toEqual([]);
  });

  it('repite solo las tiendas que faltan y después acomoda lo nuevo', () => {
    expect(toCommands(['Farmacias del Pueblo', 'Coto Digital'])).toEqual([
      ['online', '--solo', 'Coto Digital', '--solo', 'Farmacias del Pueblo'],
      ['brands'],
      ['categories'],
    ]);
  });

  it('las promos no traen productos: no hay nada que acomodar', () => {
    expect(toCommands(['Promos de Changomás', 'Cuenta DNI'])).toEqual([
      ['store-promos'],
      ['cuenta-dni'],
    ]);
  });

  it('puede faltar todo', () => {
    const folders = toCommands(DAILY_SOURCES).map(([folder]) => folder);
    expect(folders).toEqual([
      'sepa',
      'online',
      'store-promos',
      'cuenta-dni',
      'brands',
      'categories',
    ]);
  });

  it('Frávega y MODO no van: GitHub no los puede cargar', () => {
    expect(DAILY_SOURCES).toContain('Coto Digital');
    expect(DAILY_SOURCES).not.toContain('Frávega');
    expect(DAILY_SOURCES).not.toContain('MODO');
  });
});
