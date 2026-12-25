import { useEffect, useState } from 'react';
import { createStored } from './useStored';

const store = createStored('tutorial', { isAnswered: false });

// Ya lo vio, o dijo que no hace falta. No se le pregunta más.
export const answerTutorial = () => store.set({ isAnswered: true });

// ¿Hay que preguntarle si es su primera vez? Hasta saberlo, no: si no, la
// pregunta aparecería un instante a quien ya la contestó.
export function useAsksTutorial(): boolean {
  const { isAnswered } = store.useStored();
  const [isReady, setIsReady] = useState(false);
  useEffect(() => void store.ready.then(() => setIsReady(true)), []);
  return isReady && !isAnswered;
}
