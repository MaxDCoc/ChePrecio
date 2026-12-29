import { checkApi } from './api-status';

describe('¿El servidor contesta?', () => {
  afterEach(() => jest.restoreAllMocks());
  const answer = (status: number) =>
    jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response('[]', { status }));

  it('sin dirección todavía, no mira', async () => {
    const fetched = answer(200);
    expect(await checkApi('')).toEqual([]);
    expect(fetched).not.toHaveBeenCalled();
  });

  it('si anda, no dice nada', async () => {
    const fetched = answer(200);
    expect(await checkApi('https://x.test/api/')).toEqual([]);
    expect(fetched.mock.calls[0][0]).toBe('https://x.test/api/shops');
  });

  it('avisa si contesta mal o no contesta', async () => {
    answer(500);
    expect(await checkApi('https://x.test')).toEqual([
      'El servidor contesta 500',
    ]);
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('cortado'));
    expect(await checkApi('https://x.test')).toEqual([
      'El servidor no contesta',
    ]);
  });
});
