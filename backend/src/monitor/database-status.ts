// src/monitor/database-status.ts
import { type Database, select } from '../importers/shared/database';

// El plan gratis de Supabase da 500 MB: si se pasa, la base queda de solo
// lectura. Se avisa antes.
const WARN_AT_MB = 450;

export interface DatabaseStatus {
  prices: number;
  sizeMb: number;
  // Última carga buena de cada fuente
  lastImports: { source: string; date: string }[];
  problems: string[];
}

export async function getDatabaseStatus(
  db: Database,
  warnAtMb = WARN_AT_MB,
): Promise<DatabaseStatus> {
  const [{ prices, sizeMb }] = await select<{ prices: number; sizeMb: number }>(
    db,
    `SELECT (SELECT count(*)::int FROM prices WHERE valid_to IS NULL) AS prices,
       (pg_database_size(current_database()) / 1048576)::int AS "sizeMb"`,
  );
  const lastImports = await select<{ source: string; date: string }>(
    db,
    `SELECT s.name AS source, max(r.data_date)::text AS date
     FROM import_runs r JOIN sources s ON s.id = r.source_id
     WHERE r.status = 'ok' GROUP BY s.name ORDER BY s.name`,
  );
  const problems: string[] = [];
  if (prices === 0) problems.push('La base no tiene precios');
  if (sizeMb >= warnAtMb) {
    problems.push(`La base ocupa ${sizeMb} MB y el límite es de 500 MB`);
  }
  return { prices, sizeMb, lastImports, problems };
}
