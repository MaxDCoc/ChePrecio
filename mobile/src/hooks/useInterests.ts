import type { Department } from '@/api/types';
import { createStored } from './useStored';

// Los rubros que la persona quiere ver primero. Vacío: todos por igual.
export const interestsStore = createStored<Department[]>('interests', []);

export const useInterests = interestsStore.useStored;

export function toggleInterest(id: Department) {
  const ids = interestsStore.get();
  interestsStore.set(
    ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
  );
}
