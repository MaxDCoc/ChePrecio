// src/catalog/catalog.module.ts
import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { LiveLookup } from './live-lookup';

@Module({
  controllers: [CatalogController],
  providers: [CatalogService, LiveLookup],
  exports: [CatalogService],
})
export class CatalogModule {}
