// src/monitor/new-errors.ts
import { type Database, select } from '../importers/shared/database';

const MAX_SHOWN = 10;

// Las fallas de las que todavía no se avisó. Si una sigue pasando, se vuelve a
// avisar a la semana; si dejó de pasar hace tres meses, se borra.
// El registro de GitHub es público: dice dónde falló, y el detalle queda en la
// tabla app_errors.
export async function takeNewErrors(db: Database): Promise<string[]> {
  await db.query(
    `DELETE FROM app_errors WHERE last_at < now() - interval '90 days'`,
  );
  const errors = await select<{ source: string; place: string; times: number }>(
    db,
    `WITH told AS (
       UPDATE app_errors SET reported_at = now()
       WHERE reported_at IS NULL
         OR (last_at > reported_at
           AND reported_at < now() - interval '7 days')
       RETURNING source, place, times)
     SELECT source, place, sum(times)::int AS times
     FROM told GROUP BY source, place ORDER BY times DESC, place`,
  );
  const lines = errors
    .slice(0, MAX_SHOWN)
    .map(
      ({ source, place, times }) =>
        `Falló ${source === 'app' ? 'la app' : 'el servidor'} en ${place}, ${times} ${times === 1 ? 'vez' : 'veces'} (ver app_errors)`,
    );
  const rest = errors.length - lines.length;
  return rest > 0 ? [...lines, `Y en ${rest} lugares más`] : lines;
}
