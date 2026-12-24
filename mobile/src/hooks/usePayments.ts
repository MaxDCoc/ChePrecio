import { useMemo } from 'react';
import { createStored } from './useStored';

// Los bancos, billeteras y clubes que marcó la persona. Quedan en el teléfono:
// al servidor no se le cuenta qué tarjetas tiene cada uno.
const stored = createStored<string[]>('payments', []);

export function useMyPayments(): ReadonlySet<string> {
  const names = stored.useStored();
  return useMemo(() => new Set(names), [names]);
}

export function togglePayment(name: string) {
  const names = stored.get();
  stored.set(
    names.includes(name)
      ? names.filter((other) => other !== name)
      : [...names, name],
  );
}
