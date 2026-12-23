import {
  parseChains,
  parseDataDate,
  parseName,
  parsePrice,
  parseStores,
} from './sepa-parser';

const STORES_HEADER =
  'id_comercio|id_bandera|id_sucursal|sucursales_nombre|sucursales_tipo|sucursales_calle|sucursales_numero|sucursales_latitud|sucursales_longitud|sucursales_observaciones|sucursales_barrio|sucursales_codigo_postal|sucursales_localidad|sucursales_provincia';

describe('archivo de sucursales', () => {
  it('une una fila cortada por saltos de línea', () => {
    const [store] = parseStores(
      `\uFEFF${STORES_HEADER}\r\n6|1|1|Comodin 1|Hipermercado|Necochea|445|-24.183838\r\n|-65.304235\r\n| |Centro|4600|San Salvador de Jujuy|AR-Y\r\n`,
    );
    expect(store).toEqual({
      bandera: 1,
      sucursal: 1,
      name: 'Comodin 1',
      address: 'Necochea 445',
      locality: 'San Salvador de Jujuy',
      province: 'AR-Y',
      lat: -24.183838,
      lng: -65.304235,
    });
  });

  it('descarta una ubicación fuera del país, pero no la sucursal', () => {
    const [store] = parseStores(
      `${STORES_HEADER}\n10|3|0365|Nazca|Autoservicio|Nazca|1944|34.6|58.4|||1416|CABA|AR-C`,
    );
    expect(store).toMatchObject({ sucursal: 365, lat: null, lng: null });
  });
});

describe('archivo de comercio', () => {
  const text =
    'id_comercio|id_bandera|comercio_cuit|comercio_razon_social|comercio_bandera_nombre|comercio_bandera_url|comercio_ultima_actualizacion|comercio_version_sepa\r\n' +
    '11|2|30|DORINKA SRL|Changomas |www|2017-10-19T12:15:37-03:00|1.0\r\n' +
    '11|5|30|DORINKA SRL|HiperChangomas|www|2021-04-03T12:53:57-03:00|1.0\r\n\r\n' +
    'Última actualización: 2026-12-22T05:19:53-03:00\r\n';

  it('lee todas las banderas del archivo', () => {
    expect(parseChains(text)).toEqual([
      { comercio: 11, bandera: 2, name: 'Changomas' },
      { comercio: 11, bandera: 5, name: 'HiperChangomas' },
    ]);
  });

  it('usa la fecha del pie y no la de las filas, que puede ser vieja', () => {
    expect(parseDataDate(text)).toBe('2026-12-22');
    expect(parseDataDate('sin pie')).toBeNull();
  });
});

describe('fila de precio', () => {
  const row = (over: Record<number, string> = {}) =>
    [
      ...['2', '1', '004', '0000075082734', '1', 'BARRA DOVE', '53', 'gr'],
      ...['DOVE', '9900.00', '186792.45', '1', 'kgr', '', '', '', ''],
    ]
      .map((value, i) => over[i] ?? value)
      .join('|');

  it('lee precio y promos en centavos', () => {
    expect(parsePrice(row({ 13: '6600.00', 14: 'Llevando 3' }))).toMatchObject({
      bandera: 1,
      sucursal: '004',
      markedUniversal: true,
      listCents: 990000,
      promo1Cents: 660000,
      promo1Text: 'Llevando 3',
      promo2Cents: null,
    });
  });

  it('saca del texto de la promo el stock de cada sucursal', () => {
    const text = 'Vigencia al 27/12/2026 hasta agotar Stock de 3 unidades.';
    expect(parsePrice(row({ 13: '6600.00', 14: text }))).toMatchObject({
      promo1Text: 'Vigencia al 27/12/2026 hasta agotar stock',
    });
  });

  it('ignora una promo en cero o que no baja el precio', () => {
    expect(parsePrice(row({ 13: '0.00', 14: 'x' }))).toMatchObject({
      promo1Cents: null,
      promo1Text: null,
    });
    expect(parsePrice(row({ 15: '9900', 16: 'x' }))).toMatchObject({
      promo2Cents: null,
    });
  });

  it('rechaza precios imposibles y saltea lo que no es una fila', () => {
    expect(parsePrice(row({ 9: '0.01' }))).toBeNull();
    expect(parsePrice(row({ 9: '' }))).toBeNull();
    expect(parsePrice('Última actualización: 2026-12-22')).toBe('skip');
    expect(parsePrice(row({ 0: '\uFEFFid_comercio' }))).toBe('skip');
  });
});

describe('nombre', () => {
  it.each([
    ['Turrón ARCOR de maní PAQ-25-gr.', 'Turrón ARCOR de maní 25 gr'],
    ['Mate CRUZ DE MALTA x1kg PAQ-1000-gr.', 'Mate CRUZ DE MALTA x1kg'],
    ['  ACEITE  CAÑUELAS 1.5 L ', 'ACEITE CAÑUELAS 1.5 L'],
  ])('%s → %s', (raw, name) => expect(parseName(raw)).toBe(name));
});
