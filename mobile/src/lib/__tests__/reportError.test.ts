import { screenOf } from '../reportError';

describe('screenOf', () => {
  it('dice la pantalla, no qué se miraba', () => {
    expect(screenOf('/producto/2070')).toBe('/producto/[id]');
    expect(screenOf('/comparar/12/algo')).toBe('/comparar/[id]/algo');
    expect(screenOf('/')).toBe('/');
  });

  it('saca lo que el servidor no acepta', () => {
    expect(screenOf('/buscar?q=ñandú ::x')).toBe('/buscarqandx');
    expect(screenOf('')).toBe('/');
  });
});
