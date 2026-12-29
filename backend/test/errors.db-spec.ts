import type { DataSource } from 'typeorm';
import { takeNewErrors } from '../src/monitor/new-errors';
import { startTestApp } from './test-app';

type TestApp = Awaited<ReturnType<typeof startTestApp>>;

describe('Fallas y límite de pedidos', () => {
  let test: TestApp;
  let db: DataSource;
  beforeAll(async () => {
    test = await startTestApp({ REQUESTS_PER_MINUTE: '100' });
    db = test.db;
  });
  afterAll(() => test.stop());

  const findErrors = () =>
    db.query<Record<string, unknown>[]>(
      'SELECT source, place, message, times FROM app_errors ORDER BY place',
    );

  it('una falla del servidor queda anotada, sin qué se buscó', async () => {
    await db.query('ALTER TABLE products RENAME TO products_away');
    try {
      const answers = [
        await test.as().get('/api/products/123'),
        await test.as().get('/api/products/456'),
      ];
      expect(answers.map(({ status }) => status)).toEqual([500, 500]);
      // A la persona no se le cuenta qué pasó adentro
      expect(answers[0].text).not.toContain('relation');
    } finally {
      await db.query('ALTER TABLE products_away RENAME TO products');
    }
    const errors = await findErrors();
    expect(errors).toEqual([
      {
        source: 'server',
        place: 'GET /api/products/:id',
        message: 'relation "products" does not exist',
        times: 2,
      },
    ]);
  });

  it('un producto que no existe no es una falla', async () => {
    await test.as().get('/api/products/999').expect(404);
    await test.as().get('/api/no-existe').expect(404);
    await test.as().get('/api/me/settings').expect(401);
    await test.as().post('/api/errors').type('json').send('{mal').expect(400);
    expect(await findErrors()).toHaveLength(1);
  });

  it('la app avisa que se rompió', async () => {
    await test
      .as()
      .post('/api/errors')
      .send({ place: '/producto/[id]', message: 'algo de ana@mail.com' })
      .expect(204);
    expect(await findErrors()).toContainEqual({
      source: 'app',
      place: '/producto/[id]',
      message: 'algo de [mail]',
      times: 1,
    });
  });

  it('no acepta cualquier texto como lugar', async () => {
    await test
      .as()
      .post('/api/errors')
      .send({ place: 'x\n::error::hola', message: 'algo' })
      .expect(400);
  });

  it('el monitor avisa una sola vez de cada una, sin el detalle', async () => {
    expect(await takeNewErrors(db)).toEqual([
      'Falló el servidor en GET /api/products/:id, 2 veces (ver app_errors)',
      'Falló la app en /producto/[id], 1 vez (ver app_errors)',
    ]);
    expect(await takeNewErrors(db)).toEqual([]);
  });

  it('si a la semana sigue pasando, vuelve a avisar', async () => {
    await db.query(
      `UPDATE app_errors SET reported_at = now() - interval '8 days'
       WHERE source = 'app'`,
    );
    expect(await takeNewErrors(db)).toHaveLength(1);
  });

  it('las que dejaron de pasar hace mucho se borran', async () => {
    await db.query(
      `UPDATE app_errors SET last_at = now() - interval '91 days'`,
    );
    await takeNewErrors(db);
    expect(await findErrors()).toEqual([]);
  });

  // Al final: deja sin lugar a los demás
  it('quien pide demasiado tiene que esperar', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 12; i++) {
      const { status } = await test
        .as()
        .post('/api/errors')
        .send({ place: '/', message: 'otra' });
      codes.push(status);
    }
    expect(codes).toContain(204);
    expect(codes.at(-1)).toBe(429);
    const answer = await test.as().get('/api/shops').expect(429);
    expect(Number(answer.get('Retry-After'))).toBeGreaterThan(0);
    expect(answer.text).toContain('Esperá un minuto');
  });
});
