// backend/data-source.ts
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { ENTITIES } from './src/entities';

// Carga el .env manualmente (TypeORM CLI no usa NestJS)
config();

// Un Postgres local no usa conexión cifrada; Supabase sí
const url = process.env.DATABASE_URL ?? '';
const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(url);

export const AppDataSource = new DataSource({
  type: 'postgres',
  url,
  entities: ENTITIES,
  migrations: ['src/migrations/*{.ts,.js}'],
  ssl: isLocal ? false : { rejectUnauthorized: false },
});
