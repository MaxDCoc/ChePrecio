// test/photos.db-spec.ts
import type { PhotoMatch } from '../src/photos/photos.types';
import { startFakeClaude } from './fake-claude';
import { startTestApp } from './test-app';

const ANA = '11111111-1111-4111-8111-111111111111';
const LEO = '22222222-2222-4222-8222-222222222222';
const EVA = '33333333-3333-4333-8333-333333333333';
const JPEG = Buffer.from('ffd8ffe000104a464946', 'hex');
const MILK = {
  name: 'leche entera',
  brand: 'La Serenísima',
  size: '1 L',
  barcode: null,
};

describe('Reconocer por foto', () => {
  let claude: Awaited<ReturnType<typeof startFakeClaude>>;
  let server: Awaited<ReturnType<typeof startTestApp>>;

  beforeAll(async () => {
    claude = await startFakeClaude();
    server = await startTestApp({
      ANTHROPIC_BASE_URL: claude.origin,
      PHOTOS_PER_PERSON: '4',
      PHOTOS_PER_DAY: '9',
    });
    await server.db.query(`
      INSERT INTO brands (id, key, name) OVERRIDING SYSTEM VALUE
        VALUES (1, 'la serenisima', 'La Serenísima');
      INSERT INTO products (id, name, brand_id) OVERRIDING SYSTEM VALUE VALUES
        (1, 'Leche La Serenísima Entera 1 L', 1),
        (2, 'Leche La Serenísima Entera 500 ml', 1),
        (3, 'Leche La Serenísima Descremada 1 L', 1),
        (4, 'Leche Sancor Entera 1 L', NULL),
        (5, 'Fideos Matarazzo Tirabuzón 500 g', NULL);
      INSERT INTO products (id, name, content_amount, content_unit)
        OVERRIDING SYSTEM VALUE VALUES
        (6, 'Pantene shampoo detox 750 ml.', 750, 'ml'),
        (7, 'Shampoo Pantene detox 400 cc.', 400, 'ml'),
        (8, 'Shampoo Pantene detox sin datos', NULL, NULL);
      INSERT INTO product_codes (code, product_id)
        VALUES ('7790742034502', 3);
      INSERT INTO product_summaries (product_id, places, cents, usual_cents)
        SELECT id, 3, 100000, 100000 FROM products;`);
  }, 60_000);
  afterAll(async () => {
    await server?.stop();
    await claude?.stop();
  });
  beforeEach(() => server.db.query('DELETE FROM scans'));

  const send = (who?: string, photo: Buffer = JPEG) =>
    server
      .as(who)
      .post('/api/products/photo')
      .attach('photo', photo, 'foto.jpg');
  const read = async (reading: object | string, stopReason?: string) => {
    claude.answer({ reading, stopReason });
    return (await send(ANA).expect(200)).body as PhotoMatch;
  };
  const countScans = async () =>
    (await server.db.query<unknown[]>('SELECT 1 FROM scans')).length;

  it('hace falta una cuenta, y sin ella ni se consulta', async () => {
    await send().expect(401);
    expect(claude.requests).toHaveLength(0);
  });

  it('trae los que más se parecen, primero el más preciso', async () => {
    const match = await read(MILK);
    expect(match).toMatchObject({
      text: 'La Serenísima leche entera',
      isSure: false,
    });
    const ids = match.products.map(({ id }) => id);
    expect(ids[0]).toBe('1');
    expect(ids).toEqual(expect.arrayContaining(['2', '3']));
    expect(ids).not.toContain('5');

    const [{ model, messages }] = claude.requests.slice(-1);
    expect(model).toBe('claude-opus-5-6');
    expect(messages[0].content[0]).toMatchObject({
      type: 'image',
      source: { media_type: 'image/jpeg' },
    });
  });

  // "400 ml" en la foto y "400 cc." en el nombre son lo mismo
  it('primero va el del tamaño que se ve, lo escriban como lo escriban', async () => {
    const match = await read({
      name: 'shampoo detox',
      brand: 'Pantene',
      size: '400 ml',
      barcode: null,
    });
    const ids = match.products.map(({ id }) => id);
    expect(ids).toHaveLength(3);
    expect(ids[0]).toBe('7');
  });

  it('con el código de barras, es ese', async () => {
    const match = await read({ ...MILK, barcode: '7790742034502' });
    expect(match.isSure).toBe(true);
    expect(match.products.map(({ id }) => id)).toEqual(['3']);
  });

  it('un número mal leído del código no lleva a otro producto', async () => {
    const match = await read({ ...MILK, barcode: '7790742034503' });
    expect(match).toMatchObject({ isSure: false });
    expect(match.products[0].id).toBe('1');
  });

  it.each<[string, object | string, string]>([
    [
      'no hay un producto',
      { name: null, brand: null, size: null, barcode: null },
      'end_turn',
    ],
    ['la respuesta viene cortada', '{"name": "lec', 'max_tokens'],
    ['no quiere contestar', '', 'refusal'],
    ['contesta cualquier cosa', 'Es una leche', 'end_turn'],
  ])('si %s, lo dice sin inventar', async (_, reading, stopReason) => {
    expect(await read(reading, stopReason)).toEqual({
      text: null,
      isSure: false,
      products: [],
    });
    expect(await countScans()).toBe(1);
  });

  // Sin saldo y con una foto rota, Claude contesta el mismo 400
  it.each([
    [401, 'invalid x-api-key'],
    [400, 'Your credit balance is too low to access the Anthropic API.'],
    [400, 'You have reached your specified API usage limits.'],
  ])('si Claude no anda (%i), avisa y la foto no cuenta', async (...error) => {
    const [status, problem] = error;
    claude.answer({ status, problem });
    await send(ANA).expect(503);
    expect(await countScans()).toBe(0);
  });

  it('una foto que no se puede abrir cuenta como no reconocida', async () => {
    claude.answer({
      status: 400,
      problem: 'messages.0.content.0.image.source: Could not process image',
    });
    const response = await send(ANA).expect(200);
    expect(response.body).toEqual({ text: null, isSure: false, products: [] });
  });

  it('solo acepta fotos, y no muy pesadas', async () => {
    const before = claude.requests.length;
    await send(ANA, Buffer.from('<svg>')).expect(400);
    await server.as(ANA).post('/api/products/photo').expect(400);
    const huge = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]);
    await send(ANA, huge).expect(413);
    expect(claude.requests).toHaveLength(before);
    expect(await countScans()).toBe(0);
  });

  it('respeta los máximos aunque lleguen todas juntas', async () => {
    claude.answer({ reading: MILK });
    const results = async (who: string, times: number) => {
      const all = await Promise.all(
        Array.from({ length: times }, () => send(who)),
      );
      return all.map(({ status }) => status).sort();
    };
    // Cuatro por persona
    expect(await results(ANA, 6)).toEqual([200, 200, 200, 200, 429, 429]);
    const extra = await send(ANA);
    expect(extra.body).toMatchObject({
      message: expect.stringContaining('las 4 fotos de hoy') as string,
    });
    // Nueve entre todos
    expect(await results(LEO, 4)).toEqual([200, 200, 200, 200]);
    expect(await results(EVA, 2)).toEqual([200, 429]);
    // Borrar la cuenta y volver a crearla no devuelve lugar
    await server.as(ANA).delete('/api/me').expect(204);
    await send(ANA).expect(429);
    // Las de ayer no cuentan
    await server.db.query(
      `UPDATE scans SET scanned_at = now() - interval '1 day'`,
    );
    await send(ANA).expect(200);
  });
});
