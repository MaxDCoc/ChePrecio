// src/importers/shared/http.ts
import { createWriteStream } from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import type { ReadableStream } from 'stream/web';

const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; importer/1.0)' };
const TIMEOUT_MS = 30_000;
const FILE_TIMEOUT_MS = 600_000;
const ATTEMPTS = 5;

// Si el sitio no responde o está saturado, reintenta esperando cada vez más
export async function retry<T>(task: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt === ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

// Baja una página. Null si no existe.
export async function fetchText(url: string): Promise<string | null> {
  return retry(() => fetchOnce(url));
}

// Igual, pero sin reintentar: para quien además revisa lo que llegó
export async function fetchOnce(
  url: string,
  timeout = TIMEOUT_MS,
): Promise<string | null> {
  return (await fetchPage(url, timeout))?.text ?? null;
}

// Igual, con los encabezados: ahí algunas tiendas dicen cuántos productos hay
export async function fetchPage(
  url: string,
  timeout = TIMEOUT_MS,
): Promise<{ text: string; headers: Headers } | null> {
  const response = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(timeout),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${response.status} en ${url}`);
  return { text: await response.text(), headers: response.headers };
}

// Le manda datos a una página y lee lo que contesta. Null si no existe.
export async function postJson<T>(
  url: string,
  body: unknown,
): Promise<T | null> {
  return retry(async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...HEADERS, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${response.status} en ${url}`);
    return (await response.json()) as T;
  });
}

// Igual, para una página que explica sus errores: devuelve lo que contesta
// aunque haya salido mal. Con un tiempo límite no reintenta.
export async function postForAnswer<T>(
  url: string,
  body: unknown,
  timeout?: number,
): Promise<T> {
  const ask = async () => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...HEADERS, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout ?? TIMEOUT_MS),
    });
    const text = await response.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`${response.status} en ${url}`);
    }
  };
  return timeout ? ask() : retry(ask);
}

// Baja un archivo grande directo al disco, sin tenerlo entero en memoria
export async function downloadFile(url: string, path: string): Promise<void> {
  await retry(async () => {
    const response = await fetch(url, {
      headers: HEADERS,
      signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
    });
    if (!response.ok || !response.body) {
      throw new Error(`${response.status} en ${url}`);
    }
    await pipeline(
      Readable.fromWeb(response.body as ReadableStream),
      createWriteStream(path),
    );
  });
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
