// test/test-app.ts
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'http';
import request from 'supertest';
import type * as AppModuleFile from '../src/app.module';
import { startFakeAuth } from './fake-auth';
import { createTestDatabase } from './test-database';

// El servidor entero, como en internet, con una base temporal y un Supabase
// Auth de mentira
export async function startTestApp(env: Record<string, string> = {}) {
  const database = await createTestDatabase();
  const auth = await startFakeAuth();
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DATABASE_URL: database.url,
    SUPABASE_URL: auth.origin,
    SUPABASE_ANON_KEY: 'publica',
    CLAUDE_API_KEY: 'de-mentira',
    ...env,
  });
  // Recién acá: al cargarse, la app lee las variables de arriba
  const { AppModule } =
    jest.requireActual<typeof AppModuleFile>('../src/app.module');
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app: INestApplication<Server> = module.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();

  return {
    app,
    db: database.db,
    auth,
    // Sin id, alguien que no ingresó
    as: (userId?: string) => {
      const agent = request.agent(app.getHttpServer());
      if (userId) agent.auth(auth.tokenFor(userId), { type: 'bearer' });
      return agent;
    },
    stop: async () => {
      await app.close();
      await auth.stop();
      await database.destroy();
    },
  };
}
