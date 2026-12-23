// src/importers/shared/product-code.ts

// Sin espacios ni ceros a la izquierda. Null si no sirve como código.
export function normalizeCode(raw: string): string | null {
  const code = raw.trim().replace(/^0+/, '');
  return /^\d{1,14}$/.test(code) ? code : null;
}

// ¿Es un código de barras que vale en cualquier comercio?
// No alcanza con lo que informa SEPA: algunas cadenas marcan como
// universales sus códigos internos. Por eso se verifica el código mismo.
export function isUniversalCode(code: string): boolean {
  if (![8, 12, 13, 14].includes(code.length)) return false;
  // Prefijos que cada local usa para lo suyo: fiambres, verduras...
  if (code.length !== 14 && code.startsWith('2')) return false;
  if (code.length === 12 && code.startsWith('4')) return false;

  const digits = [...code.padStart(14, '0')].map(Number);
  const checkDigit = digits.pop();
  const sum = digits.reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === checkDigit;
}
