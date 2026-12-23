import { brandKey, cleanBrand } from './brand';

describe('brandKey', () => {
  it('junta las distintas formas de escribir una marca', () => {
    expect(brandKey('CAÑUELAS')).toBe(brandKey('Canuelas '));
    expect(brandKey("JOHNSON'S BABY")).toBe(brandKey('Johnsons Baby'));
    expect(brandKey('Coca-Cola')).toBe(brandKey('COCA COLA'));
  });
});

describe('cleanBrand', () => {
  it.each(['', 'SIN MARCA', 'S/M', 'GENERICO', '-', 'N/A', 'S/D', '102'])(
    '%j no es una marca',
    (raw) => expect(cleanBrand(raw)).toBeNull(),
  );

  it('deja la marca como la escribe la cadena, sin espacios de más', () => {
    expect(cleanBrand('  DOS  ANCLAS ')).toBe('DOS ANCLAS');
    expect(cleanBrand('1882')).toBe('1882');
  });
});
