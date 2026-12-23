// src/config/database-ssl.ts

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

// Un Postgres local no usa conexión cifrada; Supabase sí
export function databaseSsl(
  url: string,
): false | { rejectUnauthorized: false } {
  const isLocal =
    URL.canParse(url) && LOCAL_HOSTS.includes(new URL(url).hostname);
  return isLocal ? false : { rejectUnauthorized: false };
}
