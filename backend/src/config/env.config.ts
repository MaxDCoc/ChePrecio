// src/config/env.config.ts
import * as Joi from 'joi';

// Define el tipo de todas las variables de entorno del proyecto
// Si agregás una variable nueva, la agregás acá también
export interface EnvironmentVariables {
  // Servidor
  NODE_ENV: 'development' | 'production' | 'test';
  PORT: number;
  // Cuánto puede pedir por minuto cada conexión
  REQUESTS_PER_MINUTE: number;

  // Base de datos
  DATABASE_URL: string;

  // Supabase
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;

  // Claude, para reconocer productos por foto. Sin la clave, la app no ofrece
  // las fotos.
  CLAUDE_API_KEY: string;
  VISION_MODEL: string;
  // Cuántas fotos se reconocen por día: entre todos y cada persona
  PHOTOS_PER_DAY: number;
  PHOTOS_PER_PERSON: number;
}

// Esquema de validación — define qué es obligatorio y qué tiene default
export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),

  PORT: Joi.number().default(3000),
  REQUESTS_PER_MINUTE: Joi.number().integer().min(1).default(300),

  // required() → la app no arranca si falta esta variable
  DATABASE_URL: Joi.string().required(),

  SUPABASE_URL: Joi.string().uri().required(),
  SUPABASE_ANON_KEY: Joi.string().required(),

  CLAUDE_API_KEY: Joi.string().allow('').default(''),
  VISION_MODEL: Joi.string().default('claude-opus-5-6'),
  PHOTOS_PER_DAY: Joi.number().integer().min(0).default(200),
  PHOTOS_PER_PERSON: Joi.number().integer().min(0).default(20),
});
