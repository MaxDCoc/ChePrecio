// src/errors/errors.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { DataSource } from 'typeorm';
import type { ErrorReport } from './errors.types';

const MAX_MESSAGE = 300;
const MAX_STACK = 2000;
// Los reportes de la app llegan sin cuenta: que nadie pueda llenar la base
const MAX_ROWS = 300;

@Injectable()
export class ErrorsService {
  private readonly logger = new Logger(ErrorsService.name);

  constructor(private readonly db: DataSource) {}

  // Anotar una falla nunca puede causar otra
  async save(report: ErrorReport): Promise<void> {
    const place = clean(report.place, MAX_MESSAGE);
    const message = clean(report.message, MAX_MESSAGE);
    const stack = report.stack ? clean(report.stack, MAX_STACK) : null;
    const id = createHash('sha256')
      .update([report.source, place, message].join('\n'))
      .digest('hex')
      .slice(0, 32);
    try {
      await this.db.query(
        `INSERT INTO app_errors AS saved (id, source, place, message, stack)
         SELECT $1, $2, $3, $4, $5
         WHERE (SELECT count(*) FROM app_errors) < ${MAX_ROWS}
           OR EXISTS (SELECT 1 FROM app_errors WHERE id = $1)
         ON CONFLICT (id) DO UPDATE
           SET times = saved.times + 1, last_at = now(), stack = excluded.stack`,
        [id, report.source, place, message, stack],
      );
    } catch (error) {
      this.logger.error('No se pudo anotar la falla', error);
    }
  }
}

// Sin mails ni números largos: pueden ser de alguien, y además harían que la
// misma falla parezca distinta cada vez
export const clean = (text: string, max: number) =>
  text
    .replaceAll('\0', '')
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, '[mail]')
    .replace(/\b[\da-f]{8}-[\da-f-]{27}\b/gi, '[id]')
    .replace(/-?\d+\.\d{3,}/g, '#')
    .replace(/\d{5,}/g, '#')
    .slice(0, max);
