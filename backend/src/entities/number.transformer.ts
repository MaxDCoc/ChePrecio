// src/entities/number.transformer.ts
import { ValueTransformer } from 'typeorm';

// Postgres devuelve bigint y numeric como texto para no perder precisión.
// Nuestros importes en centavos entran de sobra en un number de JavaScript.
export const numberTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
