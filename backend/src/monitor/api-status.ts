// src/monitor/api-status.ts

const TIMEOUT_MS = 20_000;

// ¿El servidor contesta? Pide algo que además usa la base. Hasta que esté
// publicado no hay dirección, y no se mira.
export async function checkApi(url: string | undefined): Promise<string[]> {
  if (!url) return [];
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/shops`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok ? [] : [`El servidor contesta ${response.status}`];
  } catch {
    return ['El servidor no contesta'];
  }
}
