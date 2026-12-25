// src/ai/key-check.spec.ts
import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';
import { checkKey } from './key-check';

const KEY = 'clave-de-mentira';

describe('checkKey', () => {
  let server: Server;
  let status: number;
  let seen: string[];
  const before = process.env.ANTHROPIC_BASE_URL;

  beforeAll(async () => {
    server = createServer((request, response) => {
      seen.push(`${request.method} ${request.url?.split('?')[0]}`);
      response.writeHead(status, {
        'Content-Type': 'application/json',
        'x-should-retry': 'false',
      });
      response.end(
        JSON.stringify(
          status === 200
            ? { type: 'model', id: 'uno', display_name: 'Claude Uno' }
            : { type: 'error', error: { type: 'error', message: KEY } },
        ),
      );
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${port}`;
  });
  afterAll(async () => {
    if (before === undefined) delete process.env.ANTHROPIC_BASE_URL;
    else process.env.ANTHROPIC_BASE_URL = before;
    await new Promise((done) => server.close(done));
  });
  beforeEach(() => (seen = []));

  it('si anda, solo preguntó por el modelo', async () => {
    status = 200;
    const { isOk, message } = await checkKey(KEY, 'uno');
    expect(isOk).toBe(true);
    expect(message).toContain('Claude Uno');
    expect(seen).toEqual(['GET /v1/models/uno']);
  });

  it.each([
    [401, 'no acepta la clave'],
    [403, 'no tiene permiso'],
    [404, 'VISION_MODEL'],
    [500, 'Probá de nuevo'],
  ])('con un %i explica qué pasa, sin mostrar la clave', async (code, text) => {
    status = code;
    const { isOk, message } = await checkKey(KEY, 'uno');
    expect(isOk).toBe(false);
    expect(message).toContain(text);
    expect(message).not.toContain(KEY);
  });

  it.each([undefined, '', '  '])('sin clave, ni pregunta', async (key) => {
    expect((await checkKey(key, 'uno')).isOk).toBe(false);
    expect(seen).toEqual([]);
  });
});
