// test/account.db-spec.ts
import { AccountService } from '../src/account/account.service';
import { startTestApp } from './test-app';

const ANA = '11111111-1111-4111-8111-111111111111';
const LEO = '22222222-2222-4222-8222-222222222222';

describe('Cuenta', () => {
  let server: Awaited<ReturnType<typeof startTestApp>>;

  // La primera vez compila todo el servidor
  beforeAll(async () => {
    server = await startTestApp();
  }, 60_000);
  afterAll(() => server?.stop());

  it('sin ingresar se ve el catálogo, pero no los datos de nadie', async () => {
    await server.as().get('/api/categories').expect(200);
    await server.as().get('/api/me/settings').expect(401);
    await server.as().patch('/api/me/settings').send({}).expect(401);
    await server.as().delete('/api/me').expect(401);
  });

  it('cuenta con qué se ingresa', async () => {
    const config = await server.as().get('/api/config').expect(200);
    expect(config.body).toEqual({
      authUrl: `${server.auth.origin}/auth/v1`,
      authKey: 'publica',
      hasPhotos: true,
    });
  });

  it('guarda solo lo que cambió, y cada uno ve lo suyo', async () => {
    const empty = await server.as(ANA).get('/api/me/settings').expect(200);
    expect(empty.body).toEqual({});
    expect(empty.headers['cache-control']).toBe('private, no-store');

    const favorite = {
      id: '12',
      cents: 150000,
      savedAt: '2026-12-24T10:00:00.000Z',
      targetCents: null,
    };
    await server
      .as(ANA)
      .patch('/api/me/settings')
      .send({ payments: ['MODO'], favorites: [favorite] })
      .expect(200);
    await server
      .as(ANA)
      .patch('/api/me/settings')
      .send({ payments: ['MODO', 'Banco Nación'], interests: ['bebes'] })
      .expect(200);

    const saved = await server.as(ANA).get('/api/me/settings');
    expect(saved.body).toEqual({
      payments: ['MODO', 'Banco Nación'],
      interests: ['bebes'],
      favorites: [favorite],
    });
    expect((await server.as(LEO).get('/api/me/settings')).body).toEqual({});
  });

  it.each([
    ['algo que no conoce', { place: { lat: -34.6, lng: -58.4 } }],
    [
      'demasiados favoritos',
      { basket: Array(61).fill({ id: '1', quantity: 1 }) },
    ],
    [
      'un precio negativo',
      {
        favorites: [
          { id: '1', cents: -5, savedAt: '2026-12-24', targetCents: null },
        ],
      },
    ],
    ['un texto larguísimo', { payments: ['x'.repeat(200)] }],
  ])('no acepta %s', async (_, body) => {
    await server.as(LEO).patch('/api/me/settings').send(body).expect(400);
  });

  it('rechaza ingresos vencidos o de otro lado', async () => {
    const old = Math.floor(Date.now() / 1000) - 10;
    for (const options of [
      { exp: old },
      { iss: 'https://otro.example/auth/v1' },
      { aud: 'otra' },
    ]) {
      await server
        .as()
        .get('/api/me/settings')
        .set('Authorization', `Bearer ${server.auth.tokenFor(ANA, options)}`)
        .expect(401);
    }
  });

  it('al borrar la cuenta no queda nada, y un ingreso viejo no la revive', async () => {
    // Como en Supabase, donde las cuentas están en auth.users
    await server.db.query('CREATE SCHEMA auth');
    await server.db.query('CREATE TABLE auth.users (id uuid PRIMARY KEY)');
    await server.db.query('INSERT INTO auth.users VALUES ($1), ($2)', [
      ANA,
      LEO,
    ]);
    // Uno que todavía no miró si existe esa tabla
    const fresh = new AccountService(server.db);
    await fresh.remove(ANA);

    for (const table of ['users', 'user_settings', 'auth.users']) {
      const column = table === 'user_settings' ? 'user_id' : 'id';
      expect(
        await server.db.query(`SELECT 1 FROM ${table} WHERE ${column} = $1`, [
          ANA,
        ]),
      ).toEqual([]);
    }
    await expect(fresh.saveSettings(ANA, {})).rejects.toThrow('ya no existe');
    await expect(fresh.saveSettings(LEO, {})).resolves.toEqual({});
  });
});
