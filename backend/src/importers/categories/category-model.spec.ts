import { CategoryModel, type Example } from './category-model';

// Varios productos de cada categoría, como los que ya clasificaron las tiendas
function examples(category: string, brand: string, names: string[]): Example[] {
  return names.map((name) => ({ name, brand, category }));
}

const KNOWN = [
  ...examples('Gaseosas', 'Coca-Cola', [
    'Gaseosa Coca-Cola Original 1,5 L',
    'Gaseosa Coca-Cola Zero 2,25 L',
    'Gaseosa Sprite Lima Limón 1,5 L',
    'Gaseosa Fanta Naranja 500 ml',
    'Gaseosa Pepsi Black 2 L',
  ]),
  ...examples('Yerba', 'Playadito', [
    'Yerba Mate Playadito Suave 500 g',
    'Yerba Mate Playadito Con Palo 1 kg',
    'Yerba Mate Amanda 500 g',
    'Yerba Mate Taragüi 1 kg',
    'Yerba Mate Rosamonte Especial 500 g',
  ]),
  ...examples('Televisor', 'Samsung', [
    'Smart TV Samsung 50" 4K',
    'Smart TV Samsung 43" Full HD',
    'Smart TV LG 55" 4K',
    'Smart TV Noblex 32" HD',
    'Smart TV BGH 65" QLED',
  ]),
];

describe('CategoryModel', () => {
  const model = new CategoryModel(KNOWN);
  const estimate = (name: string, brand: string | null = null) =>
    model.estimate({ name, brand });

  it('reconoce un producto por las palabras de su nombre', () => {
    expect(estimate('GASEOSA DOBLE COLA POMELO 2.25LT')).toBe('Gaseosas');
    expect(estimate('YERBAS CBSE 500 GRS')).toBe('Yerba');
  });

  it('no opina si no conoce las palabras o sirven para varias', () => {
    expect(estimate('ZAPATILLA NEGRA 42')).toBeNull();
    expect(estimate('COMBO YERBA GASEOSA')).toBeNull();
    expect(estimate('')).toBeNull();
  });

  it('las palabras que nunca vio le bajan la confianza', () => {
    expect(estimate('Libro Yerba')).toBe('Yerba');
    expect(
      estimate('Libro Recetas Caseras Cocina Regional Norte Ilustrado Yerba'),
    ).toBeNull();
  });

  it('la marca ayuda a decidir', () => {
    expect(estimate('PLAYAD. SUAVE')).toBeNull();
    expect(estimate('PLAYAD. SUAVE', 'PLAYADITO')).toBe('Yerba');
  });

  it('no pone un accesorio entre los aparatos', () => {
    expect(estimate('Smart TV Philips 50"')).toBe('Televisor');
    expect(estimate('Soporte Smart TV Samsung')).toBeNull();
  });

  it('ignora las categorías con muy pocos productos', () => {
    const few = new CategoryModel([
      ...KNOWN,
      ...examples('Rara', 'X', ['Zócalo Pino', 'Zócalo Roble']),
    ]);
    expect(few.estimate({ name: 'Zócalo Cedro', brand: 'X' })).toBeNull();
  });
});
