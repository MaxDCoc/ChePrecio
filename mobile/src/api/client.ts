import Constants from 'expo-constants';

function resolveBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv;
  // En desarrollo, el backend corre en la misma computadora que Metro
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:3000/api`;
}

const BASE_URL = resolveBaseUrl();
const TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  constructor(
    message: string,
    // 0 si no hubo respuesta
    readonly status: number,
  ) {
    super(message);
  }
}

type Params = Record<string, string | number | null | undefined>;

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  params?: Params;
  // Un FormData viaja como está; lo demás, como JSON
  body?: object;
  token?: string;
  signal?: AbortSignal;
  timeout?: number;
}

// Estos traen una explicación escrita para la persona
const EXPLAINED = [401, 404, 409, 429];

export async function request<T>(
  path: string,
  { method, params = {}, body, token, signal, timeout }: Options = {},
): Promise<T> {
  const query = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, timeout ?? TIMEOUT_MS);
  try {
    const response = await fetch(`${BASE_URL}${path}${query && `?${query}`}`, {
      method,
      headers,
      body: isForm ? body : body && JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      const answer = (await response.json().catch(() => null)) as {
        message?: string | string[];
      } | null;
      const message =
        EXPLAINED.includes(response.status) &&
        typeof answer?.message === 'string'
          ? answer.message
          : 'El servidor no pudo responder. Probá de nuevo en un rato.';
      throw new ApiError(message, response.status);
    }
    return (response.status === 204 ? undefined : await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError || signal?.aborted) throw error;
    throw new ApiError(
      'No pudimos conectarnos. Revisá tu internet y probá de nuevo.',
      0,
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export const get = <T>(path: string, params?: Params, signal?: AbortSignal) =>
  request<T>(path, { params, signal });
