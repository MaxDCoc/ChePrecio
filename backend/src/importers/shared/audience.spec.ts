// src/importers/shared/audience.spec.ts
import { readAudience } from './audience';

const read = (title: string, terms: string | null, percentOff = 20) =>
  readAudience({ title, terms, percentOff });

describe('readAudience', () => {
  it.each([
    [
      'los que cobran el sueldo ahí',
      'ChangoMás con ICBC: 30% de reintegro',
      'Con tus tarjetas de débito Visa del Banco ICBC a través de MODO.\nExclusivo cartera Payroll.',
      'si cobrás el sueldo ahí',
    ],
    [
      'un plan del banco',
      '20% de Ahorro con tarjeta de débito',
      'Tope de devolución (POR MES) $15.000 - Exclusivo para clientes con plan sueldo plus. Ver exclusiones en el legal.',
      'clientes con plan sueldo plus',
    ],
    [
      'jubilados',
      'Banco Supervielle: 20% de descuento. Exclusivo Jubilados - Con Visa débito',
      null,
      'jubilados',
    ],
    [
      'una tarjeta premium',
      'SUPERMERCADOS: 30% de reintegro',
      'EXCLUSIVAMENTE LOS DIAS MIERCOLES, CON LAS TARJETAS DE CRÉDITO AMEX ICON, MASTERCARD BLACK Y VISA SIGNATURE DE LOS BANCOS DEL GRUPO.',
      'con tarjetas Icon, Black o Signature',
    ],
    [
      'elegidos por el banco',
      'Supermercados con Hipotecario: 30% de reintegro',
      'Con tu tarjeta de débito Visa a través de MODO. Exclusivo clientes seleccionados. ¿Cómo es la modalidad de uso?',
      'clientes seleccionados',
    ],
  ])('dice cuando es solo para %s', (_, title, terms, expected) => {
    expect(read(title, terms, 30)).toBe(expected);
  });

  it.each([
    [
      'no pide nada',
      'Vea con Comafi: 20% de reintegro',
      'Realizando una compra con tus tarjetas Visa y Mastercard del Banco Comafi. Oferta exclusiva para la cartera de consumo.',
    ],
    [
      'los jubilados tienen algo más, pero es para todos',
      '10% de descuento con Cuenta DNI ¡Sin Tope!. Y si sos jubilado 5% más',
      'Si sos jubilado tope de $5.000.',
    ],
    [
      'la tarjeta premium está excluida',
      'ICBC: 20% de descuento',
      'Pagando con las tarjetas Visa y Mastercard ICBC, excepto Corporate Signature.',
    ],
    [
      'sirve con todos los niveles de tarjeta',
      'Comafi: 20% de descuento',
      'Con las tarjetas Visa Classic, Gold, Platinum y Black del banco.',
    ],
    [
      'la condición es de la otra promo que explica la letra chica',
      'ICBC: 20% de descuento',
      '(1) 20% DE AHORRO CON TARJETAS VISA ICBC. (2) 30% DE AHORRO. EXCLUSIVO PARA CLIENTES QUE DEPOSITEN SU SUELDO EN ICBC.',
    ],
    ['no trae condiciones', 'MODO: 20% de reintegro', null],
  ])('no dice nada si %s', (_, title, terms) => {
    expect(read(title, terms)).toBeNull();
  });
});
