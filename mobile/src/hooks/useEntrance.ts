import { useSyncExternalStore } from 'react';

// Si ya terminó la animación de entrada. Las del inicio esperan a que se vean.
let isDone = false;
const listeners = new Set<() => void>();

export function setEntranceDone() {
  isDone = true;
  listeners.forEach((listener) => listener());
}

export const useEntranceDone = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => isDone,
  );
