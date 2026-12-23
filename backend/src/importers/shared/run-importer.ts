// src/importers/shared/run-importer.ts
import type { DataSource } from 'typeorm';
import { connect } from './database';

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
      process.exitCode = 1;
    });
}
