// src/errors/errors.controller.ts
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Cost } from '../limits/cost.decorator';
import { ErrorReportDto } from './errors.dto';
import { ErrorsService } from './errors.service';

@Controller('errors')
export class ErrorsController {
  constructor(private readonly errors: ErrorsService) {}

  // La app avisa que se rompió. Sin cuenta: le puede pasar a cualquiera.
  @Post()
  @HttpCode(204)
  @Cost(20)
  async save(@Body() report: ErrorReportDto): Promise<void> {
    await this.errors.save({ source: 'app', ...report });
  }
}
