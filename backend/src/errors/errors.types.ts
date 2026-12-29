// src/errors/errors.types.ts
import type { ErrorSource } from '../entities';

export interface ErrorReport {
  source: ErrorSource;
  // La ruta o la pantalla, sin lo que la persona escribió
  place: string;
  message: string;
  stack?: string | null;
}
