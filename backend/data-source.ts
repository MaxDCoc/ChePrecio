// backend/data-source.ts
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import { databaseSsl } from './src/config/database-ssl';
import { ENTITIES } from './src/entities';

// Carga el .env manualmente (TypeORM CLI no usa NestJS)
config();

const url = process.env.DATABASE_URL ?? '';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url,
  entities: ENTITIES,
  migrations: ['src/migrations/*{.ts,.js}'],
  ssl: databaseSsl(url),
});
