import { useMemo } from 'react';
import { createStored } from './useStored';

// Los bancos, billeteras y clubes que marcó la persona. Sin cuenta quedan solo
// en el teléfono.
export const paymentsStore = createStored<string[]>('payments', []);

export function useMyPayments(): ReadonlySet<string> {
  const names = paymentsStore.useStored();
  return useMemo(() => new Set(names), [names]);
}

export function togglePayment(name: string) {
  const names = paymentsStore.get();
  paymentsStore.set(
    names.includes(name)
      ? names.filter((other) => other !== name)
      : [...names, name],
  );
}
