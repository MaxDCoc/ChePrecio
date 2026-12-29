// src/limits/cost.decorator.ts
import { SetMetadata } from '@nestjs/common';

export const COST = 'cost';

// Cuánto cuenta un pedido para el límite por minuto. Si no se dice, uno.
export const Cost = (points: number) => SetMetadata(COST, points);
