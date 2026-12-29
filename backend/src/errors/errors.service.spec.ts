import { clean } from './errors.service';

describe('Lo que se anota de una falla', () => {
  it('no lleva mails, cuentas, ubicaciones ni números largos', () => {
    const text =
      'ana@mail.com 42601ef8-3745-484a-9d8a-383356878660 -34.603 7790895000997';
    expect(clean(text, 300)).toBe('[mail] [id] # #');
  });

  it('conserva la línea del código donde falló', () => {
    expect(clean('at search (/src/catalog.ts:189:12)', 300)).toBe(
      'at search (/src/catalog.ts:189:12)',
    );
  });

  it('tiene un largo máximo', () => {
    expect(clean('a'.repeat(500), 300)).toHaveLength(300);
  });
});
