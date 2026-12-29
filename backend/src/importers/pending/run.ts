// src/importers/pending/run.ts
// Uso: npm run import:pending
// Vuelve a cargar solo las fuentes que hoy fallaron. Cada una va por separado:
// si una falla de nuevo, las demás se cargan igual. Termina con error solo si
// lo que falta es grave o si falló algo nuestro.
import { spawnSync } from 'child_process';
import { join } from 'path';
import { connect } from '../shared/database';
import { SOURCE_FAILED } from '../shared/run-importer';
import { findPending, isSerious, toCommands } from './pending';

async function checkPending(sources?: string[]): Promise<string[]> {
  const db = await connect();
  return findPending(db, sources).finally(() => db.destroy());
}

async function main(): Promise<void> {
  const pending = await checkPending();
  if (pending.length === 0) {
    console.log('Hoy se cargó todo: no hay nada que repetir');
    return;
  }
  console.log(`Falta cargar: ${pending.join(', ')}`);
  const failures: (number | null)[] = [];
  for (const [folder, ...options] of toCommands(pending)) {
    console.log(`\n> ${[folder, ...options].join(' ')}`);
    const { status } = spawnSync(
      process.execPath,
      [
        require.resolve('ts-node/dist/bin'),
        join(__dirname, '..', folder, 'run.ts'),
        ...options,
      ],
      { stdio: 'inherit' },
    );
    if (status !== 0) failures.push(status);
  }
  if (failures.length === 0) return;

  const missing = await checkPending(pending);
  if (missing.length > 0) {
    // GitHub muestra esta línea como un aviso en la página de la corrida
    console.log(`::warning::Siguen sin cargarse: ${missing.join(', ')}`);
  }
  const isOurs =
    missing.length === 0 || failures.some((status) => status !== SOURCE_FAILED);
  if (isOurs || isSerious(missing)) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
