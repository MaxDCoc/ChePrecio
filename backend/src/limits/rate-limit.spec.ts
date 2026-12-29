import { networkOf, RateLimit } from './rate-limit';

describe('Límite de pedidos', () => {
  it('deja pasar hasta el máximo y después dice cuánto esperar', () => {
    const limit = new RateLimit(3);
    expect([1, 2, 3].map(() => limit.spend('1.1.1.1', 1, 0))).toEqual([
      0, 0, 0,
    ]);
    expect(limit.spend('1.1.1.1', 1, 15_000)).toBe(45);
  });

  it('al minuto se puede seguir', () => {
    const limit = new RateLimit(1);
    limit.spend('1.1.1.1', 1, 0);
    expect(limit.spend('1.1.1.1', 1, 59_999)).toBe(1);
    expect(limit.spend('1.1.1.1', 1, 60_000)).toBe(0);
  });

  it('lo de uno no le cuenta a otro', () => {
    const limit = new RateLimit(1);
    limit.spend('1.1.1.1', 1, 0);
    expect(limit.spend('2.2.2.2', 1, 0)).toBe(0);
  });

  it('lo que da más trabajo cuenta más', () => {
    const limit = new RateLimit(10);
    limit.spend('1.1.1.1', 5, 0);
    expect(limit.spend('1.1.1.1', 5, 0)).toBe(0);
    expect(limit.spend('1.1.1.1', 5, 0)).toBe(60);
  });

  it('en IPv6 cuenta la red, no cada dirección', () => {
    expect(networkOf('2800:810:1:2:3:4:5:6')).toBe('2800:810:1:2');
    expect(networkOf('2800:810::9')).toBe('2800:810:0:0');
    expect(networkOf('::1')).toBe('0:0:0:0');
    expect(networkOf('::ffff:1.2.3.4')).toBe('1.2.3.4');
  });
});
