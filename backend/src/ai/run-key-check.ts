// src/ai/run-key-check.ts
// Uso: npm run ai:check
// Dice si la clave de Claude del .env anda, sin mostrarla y sin gastar. Para
// mirar la de otra carpeta: npm run ai:check -- ruta/al/.env
import { config } from 'dotenv';
import { checkKey } from './key-check';

async function main(): Promise<void> {
  config({ quiet: true, path: process.argv[2] ?? '.env' });
  const { isOk, message } = await checkKey(
    process.env.CLAUDE_API_KEY,
    process.env.VISION_MODEL || 'claude-opus-5-6',
  );
  console.log(message);
  if (!isOk) process.exitCode = 1;
}

void main();
