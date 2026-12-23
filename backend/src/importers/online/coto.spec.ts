import { fetchCoto } from './coto';

const record = {
  attributes: {
    'product.displayName': ['Fideos 500 g'],
    'product.category': ['Fideos'],
    'sku.activePrice': ['1500.000000'],
    'record.id': ['00012345-00012345-200'],
  },
};
const list = { contents: [{ totalNumRecs: 1, records: [record] }] };

describe('fetchCoto', () => {
  const answer = (...bodies: unknown[]) => {
    const fetchMock = jest.spyOn(global, 'fetch');
    for (const body of bodies) {
      fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body)));
    }
    return fetchMock;
  };

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('vuelve a pedir una página que llegó sin productos', async () => {
    const fetchMock = answer({ contents: [] }, list);
    const offers = fetchCoto();
    await jest.runAllTimersAsync();
    expect(await offers).toMatchObject([
      { name: 'Fideos 500 g', listCents: 150000 },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('si nunca llegan, el error muestra qué contestó', async () => {
    const bad = { error: 'mantenimiento' };
    answer(bad, bad, bad, bad, bad);
    const failed = expect(fetchCoto()).rejects.toThrow(
      /desde el 0: .*mantenimiento/,
    );
    await jest.runAllTimersAsync();
    await failed;
  });
});
