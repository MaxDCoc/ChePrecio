// src/ai/vision.service.ts
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import Anthropic from '@anthropic-ai/sdk';
import { AppConfigService } from '../config/app.config';

export type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

// Lo que se alcanza a leer en el envase
export interface ProductReading {
  // Vacío si en la foto no hay ningún producto
  name: string | null;
  brand: string | null;
  size: string | null;
  barcode: string | null;
}

const PROMPT = `La foto la sacó una persona en la Argentina que quiere saber cuánto sale un producto. Decí cuál es, para buscarlo en un catálogo de supermercados, farmacias y casas de electrodomésticos.

- name: qué es, con las palabras que alguien escribiría en un buscador, sin la marca y en minúscula: "dulce de leche clásico", "shampoo reconstrucción completa", "lavarropas". De una a cuatro palabras, con la variedad si se lee. Sin frases publicitarias.
- brand: la marca, como figura en el envase.
- size: el contenido, con número y unidad: "400 g", "1,5 l", "30 un".
- barcode: los números que están debajo de las barras, solo si se leen todos.

Lo que no se vea va en null: no lo adivines. Si hay varios productos, es el que está más cerca del centro. Si no hay ninguno, todo va en null.`;

const TEXT = { anyOf: [{ type: 'string' }, { type: 'null' }] };
const FIELDS = ['name', 'brand', 'size', 'barcode'] as const;
const SCHEMA = {
  type: 'object',
  properties: Object.fromEntries(FIELDS.map((field) => [field, TEXT])),
  required: [...FIELDS],
  additionalProperties: false,
};

const MAX_LETTERS = 80;

// Reconoce un producto en una foto, con Claude
@Injectable()
export class VisionService {
  private readonly logger = new Logger(VisionService.name);
  private readonly client: Anthropic | null;

  constructor(private readonly config: AppConfigService) {
    const apiKey = config.claudeApiKey;
    this.client = apiKey
      ? new Anthropic({ apiKey, timeout: 25_000, maxRetries: 1 })
      : null;
  }

  // Null si no se pudo reconocer nada. Si el que falló es el servicio, un error.
  async read(photo: Buffer, type: PhotoType): Promise<ProductReading | null> {
    if (!this.client) {
      throw new ServiceUnavailableException('Las fotos no están activadas');
    }
    let answer: Anthropic.Message;
    try {
      answer = await this.client.messages.create({
        model: this.config.visionModel,
        max_tokens: 4000,
        output_config: {
          effort: 'low',
          format: { type: 'json_schema', schema: SCHEMA },
        },
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: type,
                  data: photo.toString('base64'),
                },
              },
              { type: 'text', text: PROMPT },
            ],
          },
        ],
      });
    } catch (error) {
      // Una foto que Claude no puede abrir no es culpa del servicio. Quedarse
      // sin saldo o llegar al tope de gasto, sí, y contesta el mismo 400.
      if (
        error instanceof Anthropic.BadRequestError &&
        /image/i.test(error.message)
      ) {
        this.logger.warn(`Claude rechazó la foto: ${error.message}`);
        return null;
      }
      this.logger.error('No se pudo consultar a Claude', error);
      throw new ServiceUnavailableException('No se pudo leer la foto');
    }
    return this.parse(answer);
  }

  private parse(answer: Anthropic.Message): ProductReading | null {
    const text = answer.content.find((block) => block.type === 'text')?.text;
    if (answer.stop_reason !== 'end_turn' || !text) {
      this.logger.warn(`Claude no reconoció la foto: ${answer.stop_reason}`);
      return null;
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      this.logger.warn('Claude no devolvió JSON');
      return null;
    }
    if (typeof data !== 'object' || data === null) return null;
    const read = (field: (typeof FIELDS)[number]) => {
      const value = (data as Record<string, unknown>)[field];
      return typeof value === 'string'
        ? value.trim().slice(0, MAX_LETTERS) || null
        : null;
    };
    return {
      name: read('name'),
      brand: read('brand'),
      size: read('size'),
      barcode: read('barcode'),
    };
  }
}
