// src/importers/shared/database.ts
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { ENTITIES } from '../../entities';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

// Lo que comparten la conexión y una transacción
export interface Database {
  query(sql: string, params?: unknown[]): Promise<unknown>;
}

// Los importadores se corren por consola: leen DATABASE_URL del .env.
// Una base local no usa conexión cifrada; Supabase sí.
export async function connect(): Promise<DataSource> {
  config({ quiet: true });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('Falta DATABASE_URL');
  const isLocal = LOCAL_HOSTS.includes(new URL(url).hostname);
  const db = new DataSource({
    type: 'postgres',
    url,
    entities: ENTITIES,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
  return db.initialize();
}

export async function select<T>(
  db: Database,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await db.query(sql, params)) as T[];
}

// Manda muchas filas en pocas consultas. Cada columna viaja como una lista
// y del otro lado unnest() las vuelve a armar.
export async function sendRows<T>(
  db: Database,
  rows: T[],
  sql: string,
  columns: (row: T) => unknown[],
  size = 10_000,
): Promise<void> {
  for (let start = 0; start < rows.length; start += size) {
    const values = rows.slice(start, start + size).map(columns);
    const lists = values[0].map((_, i) => values.map((row) => row[i]));
    await db.query(sql, lists);
  }
}

export async function findSourceId(
  db: Database,
  source: { name: string; kind: string; url?: string; license?: string },
): Promise<number> {
  const [{ id }] = await select<{ id: number }>(
    db,
    `INSERT INTO sources (name, kind, url, license) VALUES ($1, $2, $3, $4)
     ON CONFLICT (name) DO UPDATE
       SET kind = excluded.kind, url = excluded.url, license = excluded.license
     RETURNING id`,
    [source.name, source.kind, source.url ?? null, source.license ?? null],
  );
  return id;
}
