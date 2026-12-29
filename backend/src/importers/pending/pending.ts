// src/importers/pending/pending.ts
import { CUENTA_DNI } from '../cuenta-dni/benefit';
import { chooseStores } from '../online/stores';
import { SEPA } from '../sepa/sepa-importer';
import { type Database, select } from '../shared/database';
import { CARREFOUR, CHANGOMAS } from '../store-promos/store-promos-importer';

// Entre la carga del día y el segundo intento pasan como mucho 11 horas, y
// desde la carga del día anterior, por lo menos 19: así no se confunden
const RECENT_HOURS = 14;

const STORES = chooseStores({ sin: ['Frávega'] }).map(({ name }) => name);
const STORE_PROMOS = [CARREFOUR.name, CHANGOMAS.name];

// Lo que carga GitHub todos los días. Frávega y MODO van desde una computadora
export const DAILY_SOURCES = [
  SEPA.name,
  ...STORES,
  ...STORE_PROMOS,
  CUENTA_DNI,
];

// Las fuentes que hoy no terminaron bien: las que no tienen ninguna carga
// buena reciente (si el sitio no contesta, a veces no queda ni el registro) y
// las que fallaron en alguna cadena que después no se pudo cargar.
export async function findPending(
  db: Database,
  sources = DAILY_SOURCES,
): Promise<string[]> {
  const rows = await select<{ name: string }>(
    db,
    `WITH recent AS (
       SELECT s.name, r.chain_id, r.status = 'ok' AS is_ok,
         COALESCE(r.finished_at, r.started_at) AS at
       FROM import_runs r JOIN sources s ON s.id = r.source_id
       WHERE COALESCE(r.finished_at, r.started_at)
         > now() - make_interval(hours => $2)
     )
     SELECT w.name FROM unnest($1::text[]) WITH ORDINALITY AS w (name, position)
     WHERE NOT EXISTS (
       SELECT 1 FROM recent g WHERE g.name = w.name AND g.is_ok
     ) OR EXISTS (
       SELECT 1 FROM recent f WHERE f.name = w.name AND NOT f.is_ok
         AND NOT EXISTS (
           SELECT 1 FROM recent g WHERE g.name = f.name AND g.is_ok
             AND g.chain_id IS NOT DISTINCT FROM f.chain_id AND g.at > f.at)
     )
     ORDER BY w.position`,
    [sources, RECENT_HOURS],
  );
  return rows.map(({ name }) => name);
}

// Que una tienda esté cerrada unos días es normal, y si pasa una semana avisa
// el monitor de la base. Sin el SEPA falta la mayoría de los precios, y si
// fallan muchas juntas seguro el problema es nuestro.
const MAX_DOWN = 3;

export function isSerious(missing: string[]): boolean {
  return missing.includes(SEPA.name) || missing.length > MAX_DOWN;
}

// Qué hay que correr para cargarlas: la carpeta del importador y sus opciones
export function toCommands(pending: string[]): string[][] {
  const isPending = (name: string) => pending.includes(name);
  const stores = STORES.filter(isPending);
  const commands: string[][] = [];
  if (isPending(SEPA.name)) commands.push(['sepa']);
  if (stores.length > 0) {
    commands.push(['online', ...stores.flatMap((name) => ['--solo', name])]);
  }
  if (STORE_PROMOS.some(isPending)) commands.push(['store-promos']);
  if (isPending(CUENTA_DNI)) commands.push(['cuenta-dni']);
  // Pueden haber llegado productos nuevos
  if (isPending(SEPA.name) || stores.length > 0) {
    commands.push(['brands'], ['categories']);
  }
  return commands;
}
