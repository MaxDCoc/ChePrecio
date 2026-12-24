// src/catalog/search-text.spec.ts
import { readBarcode, toSearchTerms } from './search-text';

describe('toSearchTerms', () => {
  it.each([
    ['desodorante dove', [['desod', 'antitransp', 'antitrasp'], ['dove']]],
    ['Dove desodorantes', [['dove'], ['desod', 'antitransp', 'antitrasp']]],
    ['shampu pantene', [['shamp', 'champu', 'shmp'], ['pantene']]],
    ['cocacola', [['coca cola', 'coca-cola', 'cocacola']]],
    ['Papeles higiénicos', [['papel'], ['higienico']]],
    ['alfajores', [['alfajor']]],
    ['huevos', [['huevo']]],
    ['lays', [['lays']]],
    ['  ', []],
  ])('"%s"', (text, expected) => {
    expect(toSearchTerms(text)).toEqual(expected);
  });

  it('la pasta dental se busca con sus otros nombres', () => {
    const [toothpaste, brand] = toSearchTerms('dentífrico colgate');
    expect(toothpaste).toEqual(toSearchTerms('pasta dental')[0]);
    expect(toothpaste).toContain('crema dental');
    expect(brand).toEqual(['colgate']);
  });

  it('% y _ valen por sí mismos', () => {
    expect(toSearchTerms('100% cacao')[0]).toEqual(['100\\%']);
  });
});

describe('readBarcode', () => {
  it.each([
    ['7506306241183', '7506306241183'],
    [' 7 506306 241183 ', '7506306241183'],
    ['0007506306241183', null],
    ['12345', null],
    ['2026', null],
    ['7506306241184', null],
    ['leche 3', null],
  ])('"%s"', (text, expected) => {
    expect(readBarcode(text)).toBe(expected);
  });
});
