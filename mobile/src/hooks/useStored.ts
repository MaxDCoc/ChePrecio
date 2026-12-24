import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// Un dato que queda guardado en el teléfono y se actualiza en todas las
// pantallas a la vez
export function createStored<T>(key: string, initial: T) {
  let value = initial;
  let isReady = false;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const ready = AsyncStorage.getItem(key)
    .then((saved) => {
      // Si ya se cambió mientras cargaba, vale lo nuevo
      if (saved && !isReady) value = JSON.parse(saved) as T;
    })
    .catch(() => {})
    .finally(() => {
      isReady = true;
      notify();
    });

  const set = (next: T) => {
    value = next;
    isReady = true;
    notify();
    void AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const useStored = () =>
    useSyncExternalStore(
      subscribe,
      () => value,
      () => initial,
    );

  return { useStored, set, get: () => value, ready, subscribe };
}
