// src/photos/photos.types.ts
// Lo que contesta el servidor al mandarle una foto. La app usa estos mismos
// tipos.
import type { ProductResult } from '../catalog/catalog.types';

export interface PhotoMatch {
  // Lo que se reconoció: "La Serenísima dulce de leche". Vacío si no se
  // reconoció ningún producto.
  text: string | null;
  // Se leyó el código de barras: es ese, no uno parecido
  isSure: boolean;
  // Los del catálogo que pueden ser, primero el más parecido
  products: ProductResult[];
}
