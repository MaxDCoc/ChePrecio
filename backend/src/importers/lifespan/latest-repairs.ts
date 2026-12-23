// src/importers/lifespan/latest-repairs.ts
import { join } from 'path';
import { type Database, select } from '../shared/database';
import { downloadFile, fetchText } from '../shared/http';
import { REPAIRS_SOURCE } from './lifespan-importer';

// Open Repair publica una edición nueva una o dos veces por año
const FILES =
  'https://data.jsdelivr.com/v1/packages/gh/openrepair/data@HEAD?structure=flat';
const DOWNLOADS =
  'https://media.githubusercontent.com/media/openrepair/data/HEAD/';

export interface Edition {
  file: string;
  // Último mes con datos: "2026-07"
  month: string;
}

// El nombre dice hasta qué mes llega: "..._aggregate_202607_eee.csv".
// "non-eee" es lo que no es eléctrico: no sirve.
export function findLatestEdition(files: string[]): Edition | undefined {
  return files
    .flatMap((path) => {
      const match = /_aggregate_(\d{4})(\d{2})_eee\.csv$/.exec(path);
      if (!match) return [];
      const file = path.replace(/^\//, '');
      return [{ file, month: `${match[1]}-${match[2]}` }];
    })
    .sort((a, b) => b.month.localeCompare(a.month))[0];
}

// Baja la última edición, o devuelve null si ya está cargada
export async function downloadLatestRepairs(
  db: Database,
  folder: string,
): Promise<string | null> {
  const text = await fetchText(FILES);
  const { files = [] } = JSON.parse(text ?? '{}') as {
    files?: { name: string }[];
  };
  const latest = findLatestEdition(files.map((file) => file.name));
  if (!latest) throw new Error('Open Repair cambió cómo publica sus datos');

  const [{ month }] = await select<{ month: string | null }>(
    db,
    `SELECT to_char(max(r.data_date), 'YYYY-MM') AS month
     FROM import_runs r JOIN sources s ON s.id = r.source_id
     WHERE s.name = $1 AND r.status = 'ok'`,
    [REPAIRS_SOURCE.name],
  );
  if (month !== null && month >= latest.month) {
    console.log(`Reparaciones: ya está cargada la última, de ${month}`);
    return null;
  }
  const path = join(folder, 'open-repair.csv');
  await downloadFile(DOWNLOADS + latest.file, path);
  return path;
}
