// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { json } from 'express';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.disable('x-powered-by');
  // En Vercel, quién pide viene en un encabezado que pone Vercel. En otro lado,
  // ese encabezado lo puede inventar cualquiera.
  if (process.env.VERCEL) app.set('trust proxy', 1);

  app.setGlobalPrefix('api');

  // Aumentamos el límite del body — las fotos pueden pesar varios MB
  app.use(json({ limit: '10mb' }));

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableCors();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`ChePrecio backend corriendo en http://localhost:${port}/api`);
}

bootstrap().catch((error) => {
  console.error('Error fatal al arrancar la app:', error);
  process.exit(1);
});
