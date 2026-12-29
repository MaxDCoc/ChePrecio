// src/monitor/run.ts
// Uso: npm run db:check
// Consulta la base como lo haría la app. Corre cuatro veces por día desde
// GitHub (.github/workflows/base-de-datos.yml) para que Supabase no la pause,
// y de paso deja en memoria lo que usa la búsqueda.
// Si algo anda mal termina con error, y GitHub avisa.
import { connect } from '../importers/shared/database';
import { warmSearch } from '../importers/shared/speed';
import { checkApi } from './api-status';
import { getDatabaseStatus } from './database-status';
import { takeNewErrors } from './new-errors';

const ATTEMPTS = 3;
const WAIT_MS = 30_000;

async function check(): Promise<void> {
  const db = await connect();
  try {
    const status = await getDatabaseStatus(db);
    await warmSearch(db);
    console.log(`${status.prices} precios vigentes, ${status.sizeMb} MB`);
    for (const { source, date } of status.lastImports) {
      console.log(`  ${source}: datos del ${date}`);
    }
    const problems = [
      ...status.problems,
      ...(await checkApi(process.env.API_URL)),
      ...(await takeNewErrors(db)),
    ];
    for (const problem of problems) {
      console.error(`PROBLEMA: ${problem}`);
      process.exitCode = 1;
    }
  } finally {
    await db.destroy();
  }
}

// Un corte de unos segundos no es para alarmarse: se prueba tres veces
async function main(): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await check();
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      console.error(`Intento ${attempt}: la base no responde (${reason})`);
      if (attempt === ATTEMPTS) {
        process.exitCode = 1;
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
    }
  }
}

void main();
