import { type BrandedProduct, BrandVocabulary } from './brand-vocabulary';

const TV = 1;
const FRIDGE = 2;
const OVEN = 3;
const TOOL = 4;
const NOTEBOOK = 5;
const HEATER = 6;

const TCL = 10;
const SUKA = 11;
const ARISTON = 12;
const TRUST = 13;
const HP = 14;
const KOHINOOR = 15;
const KOH_I_NOOR = 16;
const CANON = 17;

const product = (
  name: string,
  categoryId: number,
  brandId: number | null = null,
  brand: string | null = null,
): BrandedProduct => ({ name, categoryId, brandId, brand });

const vocabulary = new BrandVocabulary([
  ...['32', '43', '55'].map((n) =>
    product(`Smart TV TCL ${n}"`, TV, TCL, 'tcl'),
  ),
  ...['A', 'B', 'C'].map((n) =>
    product(`Horno Ariston ${n}`, OVEN, ARISTON, 'ariston'),
  ),
  ...['A', 'B'].map((n) =>
    product(`Lavavajillas Ariston ${n}`, 7, ARISTON, 'ariston'),
  ),
  ...['14', '15', '16'].map((n) =>
    product(`Notebook HP ${n}`, NOTEBOOK, HP, 'hp'),
  ),
  ...['A', 'B', 'C'].map((n) =>
    product(`Heladera Kohinoor ${n}`, FRIDGE, KOHINOOR, 'kohinoor'),
  ),
  ...['A', 'B', 'C', 'D', 'E'].map((n) =>
    product(`Impresora Canon ${n}`, 8, CANON, 'canon'),
  ),
  product('Percha para auto', TV, SUKA, 'suka'),
]);

describe('BrandVocabulary', () => {
  it('corrige la marca que el nombre contradice', () => {
    expect(
      vocabulary.brandOf(product('Televisor Tcl 50" 4K', TV, SUKA, 'suka')),
    ).toBe(TCL);
  });

  it('reconoce una marca de otras categorías si vende de varias', () => {
    expect(
      vocabulary.brandOf(
        product('Heladera Ariston 450 L', FRIDGE, TRUST, 'trust gaming'),
      ),
    ).toBe(ARISTON);
  });

  it('completa la que falta', () => {
    expect(vocabulary.brandOf(product('SMART TV TCL 65', TV))).toBe(TCL);
  });

  it('no toca la que ya figura en el nombre, aunque nombre otra', () => {
    expect(
      vocabulary.brandOf(
        product('Trust Gaming TCL', TV, TRUST, 'trust gaming'),
      ),
    ).toBe(TRUST);
    expect(
      vocabulary.brandOf(
        product('Heladera Kohinoor 401', FRIDGE, KOH_I_NOOR, 'koh i noor'),
      ),
    ).toBe(KOH_I_NOOR);
  });

  it.each([
    ['la potencia', 'Electrosierra 16" 2.7 HP', TOOL],
    ['una palabra común', 'Calefactor cañón a gas', HEATER],
    ['para qué sirve', 'Base para notebook HP', NOTEBOOK],
  ])('no confunde %s con una marca', (_, name, categoryId) => {
    expect(vocabulary.brandOf(product(name, categoryId, SUKA, 'suka'))).toBe(
      SUKA,
    );
  });
});
