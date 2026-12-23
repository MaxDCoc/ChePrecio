// src/importers/lifespan/run-studies.ts
// Uso: npm run find:studies -- [días hacia atrás] [archivo donde guardarlo]
import { writeFile } from 'fs/promises';
import { describeStudies, findNewStudies } from './new-studies';

const DAY_MS = 86_400_000;
// Tres meses y unos días de más: mejor repetir uno que perderlo
const DEFAULT_DAYS = 100;

async function main([days, path]: string[]): Promise<void> {
  const from = Date.now() - Number(days ?? DEFAULT_DAYS) * DAY_MS;
  const since = new Date(from).toISOString().slice(0, 10);
  const { studies, failed } = await findNewStudies(since);
  const text = describeStudies(studies, failed);
  console.log(text);
  // Sin novedades no se escribe el archivo, y entonces no se avisa
  if (path && studies.length > 0) await writeFile(path, text);
  if (failed.length > 0) process.exitCode = 1;
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
