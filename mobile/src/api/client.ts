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

export async function get<T>(
  path: string,
  params: Params = {},
  signal?: AbortSignal,
): Promise<T> {
  const query = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel);
  const timer = setTimeout(cancel, TIMEOUT_MS);
  try {
    const response = await fetch(`${BASE_URL}${path}${query && `?${query}`}`, {
      signal: controller.signal,
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string | string[];
      } | null;
      const message =
        response.status === 404 && typeof body?.message === 'string'
          ? body.message
          : 'El servidor no pudo responder. Probá de nuevo en un rato.';
      throw new ApiError(message, response.status);
    }
    return (await response.json()) as T;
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
