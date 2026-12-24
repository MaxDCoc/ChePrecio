// src/auth/jwt.strategy.ts
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import * as jwksRsa from 'jwks-rsa';
import { AppConfigService } from '../config/app.config';
import type { CurrentUserPayload } from './current-user.decorator';

// Tiparlo elimina los "Unsafe member access on an `any` value"
interface SupabaseJwtPayload {
  sub: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: AppConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKeyProvider: jwksRsa.passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 5,
        jwksUri: `${config.supabaseUrl}/auth/v1/.well-known/jwks.json`,
      }),
      algorithms: ['ES256'],
      // Que sea un ingreso de esta base, y no otra clase de llave
      issuer: `${config.supabaseUrl}/auth/v1`,
      audience: 'authenticated',
    });
  }

  validate({ sub }: SupabaseJwtPayload): CurrentUserPayload {
    return { id: sub };
  }
}
