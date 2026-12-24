// test/fake-auth.ts
import { generateKeyPairSync, randomUUID } from 'crypto';
import { createServer, type IncomingMessage, type Server } from 'http';
import type { AddressInfo } from 'net';
import { sign } from 'jsonwebtoken';

// Hace de Supabase Auth en la computadora: registra, ingresa y firma igual que
// el de verdad, pero todo queda en la memoria. Nunca se usa en producción.
//
// Un mail que empieza con "confirmar" tiene que confirmarse con el código.
export const CODE = '123456';

interface Account {
  id: string;
  email: string;
  password: string;
  isConfirmed: boolean;
}

interface Body {
  email?: string;
  password?: string;
  token?: string;
  refresh_token?: string;
}

export async function startFakeAuth(port = 0) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', {
    namedCurve: 'P-256',
  });
  const jwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid: 'prueba',
    alg: 'ES256',
    use: 'sig',
  };
  const accounts = new Map<string, Account>();
  const refreshTokens = new Map<string, Account>();
  let origin = '';

  const tokenFor = (id: string, options: Record<string, unknown> = {}) =>
    sign({ role: 'authenticated', ...options }, privateKey, {
      algorithm: 'ES256',
      keyid: 'prueba',
      subject: id,
      ...('iss' in options ? {} : { issuer: `${origin}/auth/v1` }),
      ...('aud' in options ? {} : { audience: 'authenticated' }),
      ...('exp' in options ? {} : { expiresIn: 3600 }),
    });
  const userOf = ({ id, email, isConfirmed }: Account) => ({
    id,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    email_confirmed_at: isConfirmed ? new Date().toISOString() : null,
    app_metadata: {},
    user_metadata: {},
    identities: [{}],
    created_at: new Date().toISOString(),
  });
  const sessionOf = (account: Account) => {
    const refresh = randomUUID();
    refreshTokens.set(refresh, account);
    return {
      access_token: tokenFor(account.id),
      refresh_token: refresh,
      token_type: 'bearer',
      expires_in: 3600,
      user: userOf(account),
    };
  };
  const byToken = (request: IncomingMessage) => {
    const token = request.headers.authorization?.split('.')[1] ?? '';
    const { sub } = JSON.parse(
      Buffer.from(token, 'base64url').toString() || '{}',
    ) as { sub?: string };
    return [...accounts.values()].find(({ id }) => id === sub);
  };

  function answer(
    method: string,
    path: string,
    body: Body,
    request: IncomingMessage,
  ): [number, unknown] {
    const account = accounts.get(body.email ?? '');
    const fail = (status: number, code: string, message: string) =>
      [status, { code, error_code: code, msg: message }] as [number, unknown];

    switch (`${method} ${path}`) {
      case 'GET /.well-known/jwks.json':
        return [200, { keys: [jwk] }];
      case 'POST /signup': {
        if (account?.isConfirmed) {
          return fail(422, 'user_already_exists', 'User already registered');
        }
        const email = body.email ?? '';
        const created = {
          id: account?.id ?? randomUUID(),
          email,
          password: body.password ?? '',
          isConfirmed: !email.startsWith('confirmar'),
        };
        accounts.set(email, created);
        return [
          200,
          created.isConfirmed ? sessionOf(created) : userOf(created),
        ];
      }
      case 'POST /token?grant_type=password':
        if (!account || account.password !== body.password) {
          return fail(400, 'invalid_credentials', 'Invalid login credentials');
        }
        return account.isConfirmed
          ? [200, sessionOf(account)]
          : fail(400, 'email_not_confirmed', 'Email not confirmed');
      case 'POST /token?grant_type=refresh_token': {
        const owner = refreshTokens.get(body.refresh_token ?? '');
        return owner
          ? [200, sessionOf(owner)]
          : fail(400, 'refresh_token_not_found', 'Invalid Refresh Token');
      }
      case 'POST /verify':
        if (!account || body.token !== CODE) {
          return fail(403, 'otp_expired', 'Token has expired or is invalid');
        }
        account.isConfirmed = true;
        return [200, sessionOf(account)];
      case 'POST /recover':
      case 'POST /resend':
        return [200, {}];
      case 'GET /user':
      case 'PUT /user': {
        const owner = byToken(request);
        if (!owner) return fail(401, 'session_not_found', 'No session');
        if (body.password) owner.password = body.password;
        return [200, userOf(owner)];
      }
      case 'POST /logout':
        return [204, null];
      default:
        return fail(404, 'not_found', path);
    }
  }

  const server: Server = createServer((request, response) => {
    let text = '';
    request.on('data', (part: Buffer) => (text += part.toString()));
    request.on('end', () => {
      response.setHeader('Access-Control-Allow-Origin', '*');
      response.setHeader('Access-Control-Allow-Headers', '*, authorization');
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT');
      if (request.method === 'OPTIONS') return response.writeHead(204).end();
      const url = new URL(request.url ?? '', 'http://localhost');
      const grant = url.searchParams.get('grant_type');
      const path =
        url.pathname.replace('/auth/v1', '') +
        (grant ? `?grant_type=${grant}` : '');
      const [status, result] = answer(
        request.method ?? 'GET',
        path,
        text ? (JSON.parse(text) as Body) : {},
        request,
      );
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(result === null ? undefined : JSON.stringify(result));
    });
  });
  await new Promise<void>((done) => server.listen(port, done));
  origin = `http://localhost:${(server.address() as AddressInfo).port}`;

  return {
    origin,
    tokenFor,
    stop: () =>
      new Promise<void>((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}
