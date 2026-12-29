import { Platform } from 'react-native';
import { request } from '@/api/client';

// Lo mismo que falla diez veces seguidas se avisa una sola
const sent = new Set<string>();

// "/producto/123" → "/producto/[id]": importa la pantalla, no qué se miraba
export const screenOf = (path: string) =>
  path.replace(/\/\d+(?=\/|$)/g, '/[id]').replace(/[^\w/[\]().+-]/g, '') || '/';

// Avisa que la app se rompió, sin decir a quién. Si no se puede, no insiste:
// lo que ya anda mal no tiene que andar peor.
export function reportError(error: unknown, path: string) {
  const { message, stack } =
    error instanceof Error ? error : new Error(String(error));
  const place = screenOf(path).slice(0, 60);
  const key = `${place} ${message}`;
  if (__DEV__ || sent.has(key)) return;
  sent.add(key);
  void request('/errors', {
    method: 'POST',
    body: {
      place,
      message: `[${Platform.OS}] ${message}`.slice(0, 1000),
      stack: stack?.slice(0, 5000),
    },
  }).catch(() => {});
}
