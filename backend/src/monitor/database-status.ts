// src/monitor/database-status.ts
import { type Database, select } from '../importers/shared/database';

// El plan gratis de Supabase da 500 MB. Si el promedio del mes se pasa, puede
// cortarle el servicio a la app. Se avisa antes.
const WARN_AT_MB = 450;

// Los precios se cargan todos los días y las promos cambian menos. Si pasa
// este tiempo sin datos nuevos, la carga automática dejó de andar.
const MAX_AGE_DAYS: Record<string, number> = { prices: 7, promos: 14 };

export interface DatabaseStatus {
  prices: number;
  sizeMb: number;
  // Última carga buena de cada fuente
  lastImports: { source: string; date: string }[];
  problems: string[];
}

export async function getDatabaseStatus(
  db: Database,
  today = new Date().toISOString().slice(0, 10),
  warnAtMb = WARN_AT_MB,
): Promise<DatabaseStatus> {
  const [{ prices, sizeMb }] = await select<{ prices: number; sizeMb: number }>(
    db,
    `SELECT (SELECT count(*)::int FROM prices WHERE valid_to IS NULL) AS prices,
       (pg_database_size(current_database()) / 1048576)::int AS "sizeMb"`,
  );
  const sources = await select<{
    source: string;
    kind: string;
    date: string;
    age: number;
  }>(
    db,
    `SELECT s.name AS source, s.kind, max(r.data_date)::text AS date,
       $1::date - max(r.data_date) AS age
     FROM import_runs r JOIN sources s ON s.id = r.source_id
     WHERE r.status = 'ok' GROUP BY s.name, s.kind ORDER BY s.name`,
    [today],
  );
  const problems: string[] = [];
  if (prices === 0) problems.push('La base no tiene precios');
  if (sizeMb >= warnAtMb) {
    problems.push(`La base ocupa ${sizeMb} MB y el límite es de 500 MB`);
  }
  for (const { source, kind, date, age } of sources) {
    if (age > (MAX_AGE_DAYS[kind] ?? Infinity)) {
      problems.push(`${source} no se actualiza desde el ${date}`);
    }
  }
  const lastImports = sources.map(({ source, date }) => ({ source, date }));
  return { prices, sizeMb, lastImports, problems };
}
