// src/errors/errors.filter.ts
import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request } from 'express';
import { ErrorsService } from './errors.service';

// Anota lo que falló por culpa nuestra. Un producto que no existe o un pedido
// mal escrito no son fallas.
@Catch()
export class ErrorsFilter extends BaseExceptionFilter {
  constructor(private readonly errors: ErrorsService) {
    super();
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    if (statusOf(exception) < 500) return super.catch(exception, host);
    const request = host.switchToHttp().getRequest<Request>();
    // "products/:id", sin qué producto ni qué se buscó
    const route = (request.route as { path?: string } | undefined)?.path;
    const error =
      exception instanceof Error ? exception : new Error(String(exception));
    // Antes de responder: después, el servidor puede quedar dormido
    void this.errors
      .save({
        source: 'server',
        place: `${request.method} ${route ?? 'desconocida'}`,
        message: error.message || error.name,
        stack: error.stack,
      })
      .then(() => super.catch(exception, host));
  }
}

function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  // Los de Express, como un pedido demasiado grande, lo traen así
  const { statusCode } = (exception ?? {}) as { statusCode?: unknown };
  return typeof statusCode === 'number' ? statusCode : 500;
}
