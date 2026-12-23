import { PROMPT_STUDY } from './prompt-study';
import { EWASTE_GUIDE, weibullMean } from './general-studies';

describe('vida útil', () => {
  it('calcula el promedio de años de la guía', () => {
    // Con forma 1 el promedio es la escala; con forma 2, escala × √π/2
    expect(weibullMean(1, 10)).toBeCloseTo(10, 6);
    expect(weibullMean(2, 10)).toBeCloseTo((10 * Math.sqrt(Math.PI)) / 2, 6);
    expect(weibullMean(2.2, 16.71)).toBeCloseTo(14.8, 1);
  });

  it('todos los promedios de la guía son razonables', () => {
    for (const [name, shape, scale] of EWASTE_GUIDE) {
      const years = weibullMean(shape, scale);
      expect([name, years > 3 && years < 20]).toEqual([name, true]);
    }
  });

  it('el estudio por marca no repite marcas ni tiene meses imposibles', () => {
    for (const brands of Object.values(PROMPT_STUDY)) {
      expect(new Set(brands.map(([name]) => name)).size).toBe(brands.length);
      for (const [, sample, years, months] of brands) {
        expect(sample).toBeGreaterThanOrEqual(30);
        expect(years).toBeGreaterThanOrEqual(2);
        expect(months).toBeLessThan(12);
      }
    }
  });
});
