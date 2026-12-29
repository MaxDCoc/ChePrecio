import { EWASTE_GUIDE, HOP_STUDY, PERU_STUDY } from './general-studies';
import { isReference, REFERENCE_YEARS, REFERENCES } from './reference-years';

const names = REFERENCE_YEARS.flatMap(({ categories }) => categories);

describe('Años de referencia', () => {
  it('cada categoría está una sola vez', () => {
    expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
  });

  it('no repite lo que ya midió un estudio', () => {
    const studied = [...EWASTE_GUIDE, ...HOP_STUDY, ...PERU_STUDY].map(
      ([category]) => category,
    );
    expect(names.filter((name) => studied.includes(name))).toEqual([]);
  });

  it('distingue una tabla de un estudio', () => {
    expect(isReference(REFERENCES[0].name)).toBe(true);
    expect(isReference('PROMPT')).toBe(false);
    expect(isReference(null)).toBe(false);
  });
});
