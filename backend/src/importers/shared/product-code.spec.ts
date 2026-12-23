import { isUniversalCode, normalizeCode } from './product-code';

describe('normalizeCode', () => {
  it('saca los ceros a la izquierda y los espacios', () => {
    expect(normalizeCode(' 0000075082734 ')).toBe('75082734');
    expect(normalizeCode('7790070012050')).toBe('7790070012050');
  });

  it('devuelve null si no es un número', () => {
    expect(normalizeCode('0000000000000')).toBeNull();
    expect(normalizeCode('ABC123')).toBeNull();
    expect(normalizeCode('')).toBeNull();
  });
});

describe('isUniversalCode', () => {
  it.each(['7790070012050', '75082734', '4005808257584'])(
    'acepta %s: el dígito verificador coincide',
    (code) => expect(isUniversalCode(code)).toBe(true),
  );

  it.each([
    ['1052', 'es un código interno corto'],
    ['69700', 'una cadena lo marca como universal, pero es interno'],
    ['7790070012051', 'el dígito verificador no coincide'],
    ['2000000000008', 'el prefijo 2 es de uso interno del local'],
    ['212345678909', 'también en los códigos de 12'],
  ])('rechaza %s: %s', (code) => expect(isUniversalCode(code)).toBe(false));
});
