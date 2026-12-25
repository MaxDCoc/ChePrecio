import {
  branchName,
  formatAddress,
  formatContent,
  formatDistance,
  formatMoney,
  formatNumber,
  formatYears,
  plural,
  tidy,
  unitPrice,
} from '../format';

// En pantalla, el espacio entre número y unidad no se corta: acá se escribe
// común para que se lea
const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ');

describe('importes', () => {
  it.each([
    [480_000, '$ 4.800'],
    [80_699_900, '$ 806.999'],
    [123_456_789_00, '$ 123.456.789'],
    [99_950, '$ 999,50'],
    [99_900, '$ 999'],
    [149_435, '$ 1.494'],
    [0, '$ 0'],
  ])('%i centavos son %s', (cents, text) => {
    expect(plain(formatMoney(cents))).toBe(text);
  });

  it('por kilo, litro, unidad o metro', () => {
    expect(plain(unitPrice(260_000, 500, 'g'))).toBe('$ 5.200 por kilo');
    expect(plain(unitPrice(300_000, 1500, 'ml'))).toBe('$ 2.000 por litro');
    expect(plain(unitPrice(600_000, 12, 'unit'))).toBe('$ 500 por unidad');
  });

  it('no repite el precio si ya viene de a un kilo, ni inventa sin contenido', () => {
    expect(unitPrice(480_000, 1000, 'g')).toBeNull();
    expect(unitPrice(480_000, null, null)).toBeNull();
  });
});

it('números, distancias, años y cantidades', () => {
  expect(formatNumber(2279)).toBe('2.279');
  expect(formatNumber(999)).toBe('999');
  expect(formatDistance(0.04)).toBe('a menos de 100 m');
  expect(formatDistance(0.6)).toBe('a\u00a0600\u00a0m');
  expect(formatDistance(2.8)).toBe('a\u00a02,8\u00a0km');
  expect(formatDistance(12.4)).toBe('a\u00a012\u00a0km');
  expect(formatYears(11)).toBe('11 años');
  expect(formatYears(9.6)).toBe('9,6 años');
  expect(plural(1, 'lugar', 'lugares')).toBe('1 lugar');
  expect(plural(2279, 'lugar', 'lugares')).toBe('2.279 lugares');
});

it('cuánto trae', () => {
  expect(formatContent(500, 'g')).toBe('500 g');
  expect(formatContent(1500, 'ml')).toBe('1,5 l');
  expect(formatContent(1000, 'g')).toBe('1 kg');
  expect(formatContent(12, 'unit')).toBe('12 unidades');
  expect(formatContent(22.5, 'm')).toBe('22,5 m');
});

describe('nombres de productos', () => {
  it.each([
    ['YERBA PLAYADITO X 500 GRS', 'Yerba Playadito x 500 grs'],
    ['Leche chocolatada Cindor 1 L', 'Leche chocolatada Cindor 1 l'],
    ['Yerba Serranas 500 G', 'Yerba Serranas 500 g'],
    ['Lavarropas BGH 8KG 1400 rpm', 'Lavarropas BGH 8kg 1400 rpm'],
    ['TV LG 55QNED80', 'TV LG 55QNED80'],
    ['  Aceite   Cocinero ', 'Aceite Cocinero'],
    ['ÑOQUIS DE PAPA', 'Ñoquis de Papa'],
    // "5G" es la red del celular, no cinco gramos
    ['Celular Samsung A56 5G', 'Celular Samsung A56 5G'],
  ])('%s', (name, tidied) => {
    expect(plain(tidy(name))).toBe(tidied);
  });
});

describe('direcciones', () => {
  it.each([
    [
      'AV INDEPENDENCIA 456 456',
      'San Telmo',
      'Av Independencia 456, San Telmo',
    ],
    [
      'PUEYRREDON AV. 1131/1133/1135',
      'CAPITAL FEDERAL',
      'Pueyrredon Av. 1131, CABA',
    ],
    [
      'SARMIENTO 814 ( SAN NICOLAS)',
      'CIUDAD AUTONOMA BUENOS AIRES',
      'Sarmiento 814, CABA',
    ],
    [
      'Av. Corrientes 919',
      'Ciudad Autónoma de Buenos Aires',
      'Av. Corrientes 919, CABA',
    ],
    ['SAN JUAN 3330', null, 'San Juan 3330'],
  ])('%s', (address, locality, text) => {
    expect(formatAddress(address, locality)).toBe(text);
  });

  it('sin datos, nada', () => {
    expect(formatAddress(null, ' ')).toBeNull();
  });
});

describe('sucursales', () => {
  it.each([
    ['CL ROJAS 243', 'Día, Rojas 243'],
    ['CL 50 1234', 'Día, Calle 50 1234'],
    ['AV RIVADAVIA 5375', 'Día, Av Rivadavia 5375'],
    ['', 'Día'],
  ])('%s', (address, expected) => {
    expect(branchName('Día', address)).toBe(expected);
  });
});
