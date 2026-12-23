// src/importers/shared/http.ts

const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; importer/1.0)' };
const TIMEOUT_MS = 30_000;
const ATTEMPTS = 5;

// Baja una página. Si el sitio no responde o está saturado, reintenta
// esperando cada vez más. Null si la página no existe.
export async function fetchText(url: string): Promise<string | null> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 404) return null;
      if (response.ok) return await response.text();
      throw new Error(`${response.status} en ${url}`);
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

// Procesa una lista de a pocos por vez, para no saturar el sitio
export async function inParallel<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await task(items[i]);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}
