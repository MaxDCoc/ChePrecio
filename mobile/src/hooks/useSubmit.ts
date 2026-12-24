import { useState } from 'react';

// Un envío a la vez, con lo que salió mal escrito para la persona
export function useSubmit() {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(action: () => Promise<unknown>) {
    if (isBusy) return;
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : 'No pudimos completarlo. Probá de nuevo.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  return { isBusy, error, setError, submit };
}
