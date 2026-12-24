// src/catalog/catalog.types.ts
// Lo que contesta el catálogo. La app móvil usa estos mismos tipos, así que
// este archivo no puede importar nada del backend.

export type ContentUnit = 'ml' | 'g' | 'unit' | 'm';

// Los importes van en centavos, como en la base
export type CategoryKind = 'consumable' | 'durable';

export interface ProductResult {
  id: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  // En cuántas sucursales y tiendas online se vende, y desde qué precio
  places: number;
  cents: number;
}

export interface CategoryResult {
  id: number;
  name: string;
  kind: CategoryKind;
  products: number;
  // La foto del producto que se vende en más lugares
  imageUrl: string | null;
}

// Un producto rebajado, en el lugar más barato de los que quedan cerca
export interface Deal {
  id: string;
  name: string;
  brand: string | null;
  imageUrl: string;
  cents: number;
  // Lo que sale normalmente
  wasCents: number;
  percent: number;
  chain: string;
  isOnline: boolean;
  address: string | null;
  locality: string | null;
  km: number | null;
}

// Una marca de locales. Carrefour son cuatro cadenas en la base (Express,
// Market, Maxi e Hipermercado), pero para la gente es una sola.
export interface ShopBrand {
  name: string;
  chainIds: number[];
  branches: number;
  isOnline: boolean;
}

export interface ProductDetail extends Omit<ProductResult, 'cents'> {
  cents: number | null;
  contentAmount: number | null;
  contentUnit: ContentUnit | null;
  category: {
    id: number;
    name: string;
    kind: CategoryKind;
    // Se dedujo del nombre: 1 de cada 10 está mal
    isEstimated: boolean;
  } | null;
}

// Un precio en una cadena. Si varias sucursales cercanas tienen el mismo,
// es la más cercana y "branches" dice cuántas son.
export interface Offer {
  chainId: number;
  chain: string;
  isOnline: boolean;
  cents: number;
  listCents: number;
  // Una oferta con condición ("2do al 50%"): se muestra con su texto
  offerCents: number | null;
  offerText: string | null;
  url: string | null;
  address: string | null;
  locality: string | null;
  lat: number | null;
  lng: number | null;
  km: number | null;
  branches: number;
}

export interface Promotion {
  id: string;
  chainIds: number[];
  title: string;
  percentOff: number | null;
  installments: number | null;
  interestFree: boolean | null;
  capCents: number | null;
  capPeriod: 'purchase' | 'day' | 'week' | 'month' | 'total' | null;
  minCents: number | null;
  channel: 'store' | 'online' | 'both';
  url: string | null;
  issuers: string[];
}

// Las promos de hoy de un banco o billetera, de la mejor a la peor
export interface IssuerPromotions {
  issuer: string;
  promotions: (Promotion & { shops: string[] })[];
}

export interface ProductOffers {
  offers: Offer[];
  // Las promos con medios de pago que valen hoy en esas cadenas
  promotions: Promotion[];
}

interface ComparedProduct {
  id: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  cents: number;
  categoryIsEstimated: boolean;
  // Su puesto: 1 es el que más conviene
  rank: number;
}

export interface ComparedConsumable extends ComparedProduct {
  contentAmount: number;
  // Por kilo, litro, unidad o metro
  centsPerUnit: number;
  chain: string;
}

export interface ComparedDurable extends ComparedProduct {
  // Años de vida útil: de la marca, si hay dato; si no, el promedio
  years: number | null;
  isBrandData: boolean;
  sources: string | null;
  centsPerYear: number | null;
  // De 0 a 10, no son años
  durabilityScore: number | null;
}

export interface Repair {
  fault: string;
  cases: number;
  repairedPercent: number;
}

interface ComparisonBase {
  category: { id: number; name: string };
  // Cuántos productos se compararon
  total: number;
}

export type Comparison =
  | (ComparisonBase & {
      kind: 'consumable';
      unit: 'kg' | 'l' | 'unit' | 'm' | null;
      items: ComparedConsumable[];
    })
  | (ComparisonBase & {
      kind: 'durable';
      // Los grupos de tamaño que hay, y el que se comparó (vacío: todos)
      sizes: { id: number; label: string; products: number }[];
      size: number | null;
      items: ComparedDurable[];
      repairs: Repair[];
    });
