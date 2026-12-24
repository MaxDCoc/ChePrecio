// src/photos/photos.module.ts
import { Module } from '@nestjs/common';
import { AccountModule } from '../account/account.module';
import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';
import { CatalogModule } from '../catalog/catalog.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  imports: [AccountModule, AiModule, AuthModule, CatalogModule],
  controllers: [PhotosController],
  providers: [PhotosService],
})
export class PhotosModule {}
