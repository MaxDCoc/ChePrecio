// src/limits/rate-limit.guard.ts
import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppConfigService } from '../config/app.config';
import { COST } from './cost.decorator';
import { RateLimit } from './rate-limit';

// Que nadie, con un programa, deje sin lugar a los demás. Con datos móviles,
// muchas personas salen a internet por la misma dirección: por eso el máximo
// es alto.
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly limit: RateLimit;

  constructor(
    config: AppConfigService,
    private readonly reflector: Reflector,
  ) {
    this.limit = new RateLimit(config.requestsPerMinute);
  }

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const cost = this.reflector.getAllAndOverride<number | undefined>(COST, [
      context.getHandler(),
      context.getClass(),
    ]);
    const wait = this.limit.spend(
      http.getRequest<Request>().ip ?? '',
      cost ?? 1,
    );
    if (wait === 0) return true;
    http.getResponse<Response>().setHeader('Retry-After', wait);
    throw new HttpException(
      'Hiciste muchas búsquedas seguidas. Esperá un minuto y probá de nuevo.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
