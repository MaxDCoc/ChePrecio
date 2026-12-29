// src/errors/errors.module.ts
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ErrorsController } from './errors.controller';
import { ErrorsFilter } from './errors.filter';
import { ErrorsService } from './errors.service';

@Module({
  controllers: [ErrorsController],
  providers: [ErrorsService, { provide: APP_FILTER, useClass: ErrorsFilter }],
})
export class ErrorsModule {}
