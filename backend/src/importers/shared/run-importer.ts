// src/importers/shared/run-importer.ts
import type { DataSource } from 'typeorm';
import { connect } from './database';

// Con qué número termina un importador. Que una fuente no conteste es normal; si
// se corta por otra cosa, el error es nuestro.
export const SOURCE_FAILED = 1;
export const CRASHED = 2;

// Conecta, corre el importador con los argumentos de la consola y cierra.
// Si algo falla, el proceso termina con error para que se note.
export function runImporter(
  importer: (db: DataSource, args: string[]) => Promise<void>,
): void {
  connect()
    .then(async (db) => {
      try {
        await importer(db, process.argv.slice(2));
      } finally {
        await db.destroy();
      }
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = CRASHED;
    });
}
