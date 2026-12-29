// src/limits/rate-limit.ts
import { isIPv6 } from 'net';

const WINDOW_MS = 60_000;
// A partir de cuántas conexiones conviene olvidar las viejas
const CLEAN_OVER = 5_000;

// Cuánto pidió cada conexión en el último minuto. Se guarda en memoria: nadie
// queda anotado, y a la base no le suma trabajo.
export class RateLimit {
  private readonly used = new Map<string, { points: number; endsAt: number }>();

  constructor(private readonly max: number) {}

  // Cuántos segundos tiene que esperar. Cero: puede seguir.
  spend(address: string, points: number, now = Date.now()): number {
    if (this.used.size > CLEAN_OVER) this.clean(now);
    const key = networkOf(address);
    const current = this.used.get(key);
    if (!current || current.endsAt <= now) {
      this.used.set(key, { points, endsAt: now + WINDOW_MS });
      return 0;
    }
    current.points += points;
    return current.points > this.max
      ? Math.ceil((current.endsAt - now) / 1000)
      : 0;
  }

  private clean(now: number) {
    for (const [key, { endsAt }] of this.used) {
      if (endsAt <= now) this.used.delete(key);
    }
  }
}

// En IPv6 cada casa tiene millones de direcciones: cuenta la red entera
export function networkOf(address: string): string {
  if (!isIPv6(address) || address.startsWith('::ffff:')) {
    return address.replace('::ffff:', '');
  }
  const [start, end] = address.split('::');
  const head = start.split(':').filter(Boolean);
  const tail = end?.split(':').filter(Boolean) ?? [];
  const zeros = Array<string>(Math.max(0, 8 - head.length - tail.length));
  return [...head, ...zeros.fill('0'), ...tail].slice(0, 4).join(':');
}
