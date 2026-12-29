import { findRepairAge } from './repair-ages';

describe('findRepairAge', () => {
  it('encuentra la marca escrita de cualquier forma', () => {
    expect(findRepairAge('Heladera', 'GAFA')).toEqual({
      years: 8.4,
      cases: 61,
    });
  });

  it('la misma marca en otro producto no tiene el dato', () => {
    expect(findRepairAge('Lavarropas', 'Gafa')).toBeNull();
  });

  it('sin marca, o con una sin casos, no inventa', () => {
    expect(findRepairAge('Heladera', null)).toBeNull();
    expect(findRepairAge('Heladera', 'Electrolux')).toBeNull();
  });
});
