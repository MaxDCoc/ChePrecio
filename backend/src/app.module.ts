// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AppConfigModule } from './config/config.module';
import { validationSchema } from './config/env.config';
import { ENTITIES } from './entities';
import { AccountModule } from './account/account.module';
import { SupabaseModule } from './supabase/supabase.module';
import { CatalogModule } from './catalog/catalog.module';
import { ItemsModule } from './items/items.module';
import { PhotosModule } from './photos/photos.module';
import { ErrorsModule } from './errors/errors.module';
import { RateLimitGuard } from './limits/rate-limit.guard';
import { databaseSsl } from './config/database-ssl';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
      validationOptions: { abortEarly: false },
    }),

    AppConfigModule,

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('DATABASE_URL'),
        entities: ENTITIES,
        synchronize: false,
        ssl: databaseSsl(config.get<string>('DATABASE_URL', '')),
        logging: config.get('NODE_ENV') === 'development',
        // Carpeta donde van las migraciones
        migrations: [__dirname + '/migrations/*{.ts,.js}'],
      }),
    }),

    AccountModule,
    SupabaseModule,
    CatalogModule,
    ItemsModule,
    PhotosModule,
    ErrorsModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: RateLimitGuard }],
})
export class AppModule {}
