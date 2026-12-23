import { findContent } from './content';

describe('findContent', () => {
  // [nombre, cantidad informada, unidad informada, resultado]
  it.each([
    // El nombre manda: varias cadenas informan "1 unidad" para todo
    ['CAFE LISTO CHOCOCCINO NESCAFE X 270 CC', 1, 'UNI', [270, 'ml']],
    ['ALIMENTO PERROS PEDIGREE CACHORROS 3KG', 1, 'UNI', [3000, 'g']],
    ['Mate CRUZ DE MALTA Tradicional ST x1kg', 1, 'gr.', [1000, 'g']],
    ['TERMA AMARGO SERRANO CERO 1.35L', 1.35, 'L', [1350, 'ml']],
    ['ACEITE GIRASOL 1,5 LT', 1, 'UN', [1500, 'ml']],
    ['EQS STEVIA X 100 UN SOB', 1, 'gr', [100, 'unit']],
    // Si el nombre no lo dice, vale lo informado
    ['ARVEJAS OLINTO PARTIDAS', 400, 'gr', [400, 'g']],
    ['ACEITE GIRASOL CANUELAS', 900, 'cm3', [900, 'ml']],
    ['ARROZ LARGO', 1, 'KG', [1000, 'g']],
    // Paquetes: se cuenta todo lo que trae
    ['CERVEZA QUILMES 6X473 ML', 1, 'UNI', [2838, 'ml']],
    ['GASEOSA PACK X 4 354 CC', 1, 'UNI', null],
  ])('%s → %j', (name, amount, unit, expected) => {
    const content = findContent(name, amount, unit);
    expect(content && [content.amount, content.unit]).toEqual(expected);
  });

  it('no inventa: "1 gr" o "1 unidad" son relleno, no un contenido', () => {
    expect(findContent('DESODORANTE NIVEA ROLL ON', 1, 'ml')).toBeNull();
    expect(findContent('TOMA DE PRESION', 1, 'EA')).toBeNull();
  });

  it('descarta tamaños imposibles', () => {
    expect(findContent('YERBA MATE', 900000, 'kg')).toBeNull();
  });

  it('no confunde un modelo o una potencia con un contenido', () => {
    expect(findContent('CELULAR SAMSUNG A15 4G', 1, 'UNI')).toBeNull();
    expect(findContent('LICUADORA 700 W', 1, 'UNI')).toBeNull();
  });
});
