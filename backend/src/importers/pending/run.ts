// src/importers/pending/run.ts
// Uso: npm run import:pending
// Vuelve a cargar solo las fuentes que hoy fallaron. Cada una va por separado:
// si una falla de nuevo, las demás se cargan igual.
import { spawnSync } from 'child_process';
import { join } from 'path';
import { connect } from '../shared/database';
import { findPending, toCommands } from './pending';

async function main(): Promise<void> {
  const db = await connect();
  const pending = await findPending(db).finally(() => db.destroy());
  if (pending.length === 0) {
    console.log('Hoy se cargó todo: no hay nada que repetir');
    return;
  }
  console.log(`Falta cargar: ${pending.join(', ')}`);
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
    if (status !== 0) process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
