// src/importers/sepa/latest-file.ts
import { join } from 'path';
import { downloadFile, fetchText } from '../shared/http';

const DATASET =
  'https://datos.produccion.gob.ar/api/3/action/package_show?id=sepa-precios';

export interface Resource {
  format: string;
  url: string;
  last_modified: string;
}

// Hay un ZIP por día de la semana y cada uno se pisa a los siete días. El
// más nuevo se sabe por la fecha, no por el nombre: si un día no publican,
// el de ese día sigue siendo el de la semana pasada.
export function findLatestZip(resources: Resource[]): Resource | undefined {
  return resources
    .filter((resource) => resource.format.toUpperCase() === 'ZIP')
    .sort((a, b) => b.last_modified.localeCompare(a.last_modified))[0];
}

// Baja el último archivo del SEPA y devuelve dónde quedó
export async function downloadLatestSepa(folder: string): Promise<string> {
  const text = await fetchText(DATASET);
  const { result } = JSON.parse(text ?? '{}') as {
    result?: { resources: Resource[] };
  };
  const latest = findLatestZip(result?.resources ?? []);
  if (!latest) throw new Error('El SEPA no publicó ningún archivo');
  console.log(`Bajando ${latest.url} (${latest.last_modified.slice(0, 10)})`);
  const path = join(folder, 'sepa.zip');
  await downloadFile(latest.url, path);
  return path;
}
