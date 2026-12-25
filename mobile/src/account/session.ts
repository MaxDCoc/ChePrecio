import {
  AuthClient,
  type AuthError,
  isAuthRetryableFetchError,
  type Session,
} from '@supabase/auth-js';
import { Platform } from 'react-native';
import { ApiError, get, request } from '@/api/client';
import type { PublicConfig } from '@/api/types';
import { createStored } from '@/hooks/useStored';
import { secureStorage } from '@/lib/secureStorage';

export interface Account {
  id: string;
  email: string;
}

// Quién ingresó. Se guarda aparte de la sesión para mostrarlo al instante,
// también sin internet.
const account = createStored<Account | null>('account', null);
const config = createStored<PublicConfig | null>('auth-config', null);

export const useAccount = account.useStored;
export const getAccount = account.get;
export const accountReady = account.ready;
export const onAccountChange = account.subscribe;

const isWeb = Platform.OS === 'web';

// Qué hacer cuando alguien llega desde el mail para cambiar la contraseña
let onRecovery = () => {};
export const setOnRecovery = (action: () => void) => (onRecovery = action);

type Client = InstanceType<typeof AuthClient>;

let client: Promise<Client> | null = null;

async function createClient(): Promise<Client> {
  await config.ready;
  const { authUrl, authKey } = await get<PublicConfig>('/config').then(
    (fresh) => {
      config.set(fresh);
      return fresh;
    },
    (error: unknown) => {
      const known = config.get();
      if (!known) throw error;
      return known;
    },
  );
  const created = new AuthClient({
    url: authUrl,
    headers: { apikey: authKey },
    storage: secureStorage,
    storageKey: 'session',
    flowType: 'implicit',
    // Se renueva sola cada vez que se usa: no hace falta un reloj
    autoRefreshToken: false,
    // Al tocar el enlace del mail, la página ya abre con la sesión
    detectSessionInUrl: isWeb,
  });
  created.onAuthStateChange((event, session) => {
    remember(session);
    if (event === 'PASSWORD_RECOVERY') onRecovery();
  });
  return created;
}

function getClient(): Promise<Client> {
  client ??= createClient().catch((error: unknown) => {
    client = null;
    throw error;
  });
  return client;
}

function remember(session: Session | null) {
  const next = session && {
    id: session.user.id,
    email: session.user.email ?? '',
  };
  const now = account.get();
  if (next?.id !== now?.id || next?.email !== now?.email) account.set(next);
}

// Los enlaces del mail traen la sesión en la dirección
export const comesFromMail = () =>
  isWeb && /[#&](access_token|error_code)=/.test(window.location.hash);

// Al abrir desde el mail hay que leer la dirección enseguida
export async function readMailLink() {
  await getClient();
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El mail o la contraseña no coinciden.',
  user_already_exists: 'Ya hay una cuenta con ese mail. Ingresá con ella.',
  email_exists: 'Ya hay una cuenta con ese mail. Ingresá con ella.',
  weak_password: 'Elegí una contraseña más larga o menos común.',
  same_password: 'Es la misma que tenías. Elegí otra.',
  otp_expired: 'Ese código no es, o ya venció. Podés pedir otro.',
  email_address_invalid: 'Ese mail no parece válido.',
  email_address_not_authorized:
    'Todavía no podemos mandar mails a esa dirección.',
  validation_failed: 'Ese mail no parece válido.',
  over_email_send_rate_limit:
    'Ya te mandamos varios mails. Esperá unos minutos y probá de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Esperá un minuto.',
};

function explain(error: AuthError): Error {
  if (isAuthRetryableFetchError(error)) {
    return new ApiError(
      'No pudimos conectarnos. Revisá tu internet y probá de nuevo.',
      0,
    );
  }
  return new Error(
    MESSAGES[error.code ?? ''] ??
      'No pudimos completarlo. Probá de nuevo en un rato.',
  );
}

const check = ({ error }: { error: AuthError | null }) => {
  if (error) throw explain(error);
};

// "confirm": falta el código que llega por mail
export type Outcome = 'in' | 'confirm';

const homeUrl = () => (isWeb ? window.location.origin : undefined);

export async function signUp(
  email: string,
  password: string,
): Promise<Outcome> {
  const auth = await getClient();
  const result = await auth.signUp({
    email,
    password,
    options: { emailRedirectTo: homeUrl() },
  });
  check(result);
  if (result.data.session) return 'in';
  // Para no contar quién tiene cuenta, responde igual pero sin identidades
  if (result.data.user?.identities?.length === 0) {
    throw new Error(MESSAGES.user_already_exists);
  }
  return 'confirm';
}

export async function signIn(
  email: string,
  password: string,
): Promise<Outcome> {
  const auth = await getClient();
  const result = await auth.signInWithPassword({ email, password });
  if (result.error?.code === 'email_not_confirmed') {
    // El código de cuando se registró ya pudo vencer: va otro. Si no sale, en
    // la pantalla del código se puede volver a pedir.
    await sendCode(email, 'email').catch(() => {});
    return 'confirm';
  }
  check(result);
  return 'in';
}

export async function confirmCode(
  email: string,
  token: string,
  type: 'email' | 'recovery',
) {
  const auth = await getClient();
  check(await auth.verifyOtp({ email, token, type }));
}

export async function sendCode(email: string, type: 'email' | 'recovery') {
  const auth = await getClient();
  check(
    type === 'recovery'
      ? await auth.resetPasswordForEmail(email, { redirectTo: homeUrl() })
      : await auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: homeUrl() },
        }),
  );
}

export async function changePassword(password: string) {
  const auth = await getClient();
  check(await auth.updateUser({ password }));
}

// Olvida la sesión de este dispositivo. Los demás siguen adentro.
export async function forgetSession() {
  try {
    const auth = await getClient();
    await auth.signOut({ scope: 'local' });
  } catch {
    // Sin internet, igual se cierra acá
    await secureStorage.removeItem('session');
    client = null;
  }
  account.set(null);
}

type AuthorizedOptions = Omit<Parameters<typeof request>[1], 'token'>;

// Un pedido en nombre de quien ingresó
export async function authorized<T>(
  path: string,
  options?: AuthorizedOptions,
): Promise<T> {
  const auth = await getClient();
  const { data, error } = await auth.getSession();
  if (error && isAuthRetryableFetchError(error)) throw explain(error);
  if (!data.session) {
    account.set(null);
    throw new ApiError('Volvé a ingresar a tu cuenta.', 401);
  }
  return request<T>(path, { ...options, token: data.session.access_token });
}
