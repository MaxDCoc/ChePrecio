import { cleanText, textOrNull, toCents } from './text';

describe('text', () => {
  it('limpia espacios comunes y duros', () => {
    expect(cleanText('  TAPA\u00a0 DE   NALGA ')).toBe('TAPA DE NALGA');
    expect(textOrNull('  ')).toBeNull();
    expect(textOrNull(undefined)).toBeNull();
  });

  it.each([
    ['9900.00', 990000],
    ['3341', 334100],
    ['.60', 60],
    ['01945.00', 194500],
    ['1250,5', 125050],
    ['1.1', 110],
  ])('%s son %d centavos', (raw, cents) => expect(toCents(raw)).toBe(cents));

  it.each(['', '0.00', '-5', 'abc', '1.250,50', undefined])(
    '%s no es un importe',
    (raw) => expect(toCents(raw)).toBeNull(),
  );
});
