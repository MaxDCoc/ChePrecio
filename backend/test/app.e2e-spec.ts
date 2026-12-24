// test/app.e2e-spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { Server } from 'http';

describe('AppController (e2e)', () => {
  let app: INestApplication;

  // beforeAll levanta la app UNA SOLA VEZ para todos los tests
  // de este archivo (no en cada test, sería muy lento)
  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api'); // igual que en main.ts
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api', () => {
    it('debería responder Hello World', () => {
      return request(app.getHttpServer() as Server)
        .get('/api')
        .expect(200)
        .expect('Hello World!');
    });
  });

  // Con una cuenta de verdad se prueba en account.db-spec.ts
  describe('GET /api/me/settings', () => {
    it('sin cuenta responde 401', () => {
      return request(app.getHttpServer() as Server)
        .get('/api/me/settings')
        .expect(401);
    });

    it('con un token inválido responde 401', () => {
      return request(app.getHttpServer() as Server)
        .get('/api/me/settings')
        .set('Authorization', 'Bearer token-invalido-falso')
        .expect(401);
    });
  });
});
