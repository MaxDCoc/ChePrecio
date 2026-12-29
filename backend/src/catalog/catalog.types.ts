// src/catalog/catalog.types.ts
// Lo que contesta el catálogo. La app móvil usa estos mismos tipos, así que
// este archivo no puede importar nada del backend.

export type ContentUnit = 'ml' | 'g' | 'unit' | 'm';

// Los importes van en centavos, como en la base
export type CategoryKind = 'consumable' | 'durable';

// Los rubros. Agrupan las categorías de todas las tiendas.
export type Department =
  | 'almacen'
  | 'bebidas'
  | 'frescos'
  | 'limpieza'
  | 'perfumeria'
  | 'farmacia'
  | 'bebes'
  | 'mascotas'
  | 'electro'
  | 'tecnologia'
  | 'hogar'
  | 'herramientas'
  | 'juguetes'
  | 'ropa'
  | 'deportes';

export interface ProductResult {
  id: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  // En cuántas sucursales y tiendas online se vende, y desde qué precio
  places: number;
  cents: number;
}

// Un producto guardado, con el lugar donde sale menos cerca y online. Vacío si
// ahí no lo vende nadie.
export interface ListedProduct extends ProductResult {
  here: {
    cents: number;
    chain: string;
    isOnline: boolean;
    km: number | null;
  } | null;
}

// Cómo se ordena una búsqueda
export type SearchSort =
  | 'relevant'
  | 'sold'
  | 'discount'
  | 'lessDiscount'
  | 'cheap'
  | 'expensive'
  | 'unit'
  | 'name';

// Un producto de la búsqueda avanzada, con el precio más bajo de los lugares
// que se eligieron: "cents" es ese precio, no el más bajo del país
export interface FoundProduct extends ProductResult {
  chain: string;
  isOnline: boolean;
  km: number | null;
  // Lo que sale normalmente, si está rebajado, y cuánto menos es
  wasCents: number | null;
  percent: number;
  // Una oferta con condición que sale menos todavía: "2do al 50%"
  offer: {
    text: string;
    cents: number;
    chain: string;
    // Si es solo para los socios de un club
    club: string | null;
  } | null;
  // Por kilo, litro, unidad o metro
  centsPerUnit: number | null;
  contentUnit: ContentUnit | null;
}

export interface SearchPage {
  // Si son demasiados se miran los que más se venden, y "isPartial" lo avisa
  total: number;
  isPartial: boolean;
  // Dos precios que parten los resultados en tres partes parecidas
  priceMarks: number[];
  items: FoundProduct[];
}

// Con qué se puede seguir filtrando lo que se buscó
export interface SearchOptions {
  departments: Department[];
  categories: { id: number; name: string; kind: CategoryKind }[];
  brands: { id: number; name: string }[];
}

export interface CategoryResult {
  id: number;
  name: string;
  kind: CategoryKind;
  department: Department | null;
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
  // Cuántas de esas sucursales están cerca de la persona
  nearby: number;
  // Tiene tienda online que entrega ahí
  isOnline: boolean;
}

// Una sucursal, para buscar solo en ella
export interface Branch {
  id: number;
  chain: string;
  address: string;
  locality: string | null;
  // Vacío si no se sabe desde dónde se mira
  km: number | null;
}

export interface ProductDetail extends Omit<ProductResult, 'cents'> {
  cents: number | null;
  // Lo que sale normalmente: el precio del medio entre todos los lugares
  usualCents: number | null;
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
  // Si es solo para los socios de un club: "Mi Carrefour"
  club: string | null;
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
  // Para quién es, si no alcanza con tener la tarjeta: "jubilados"
  audience: string | null;
  issuers: string[];
}

export type PaymentKind = 'bank' | 'wallet' | 'club';

// Un club de descuentos de un supermercado, y cómo sumarse
export interface Club {
  name: string;
  // Dónde sirve, si es en una sola cadena
  shop: string | null;
  isFree: boolean;
  about: string;
  url: string | null;
  // Si cargamos sus descuentos. Los de algunos son cupones personales, que se
  // ven solo en su app.
  hasPrices: boolean;
}

// Con qué se puede pagar, para que cada uno marque lo que tiene
export interface PaymentOptions {
  banks: string[];
  wallets: string[];
  clubs: Club[];
}

// Las promos de hoy de un banco, billetera o club, de la mejor a la peor
export interface IssuerPromotions {
  issuer: string;
  kind: PaymentKind;
  promotions: (Promotion & { shops: string[] })[];
}

export interface ProductOffers {
  offers: Offer[];
  // Las promos con medios de pago que valen hoy en esas cadenas
  promotions: Promotion[];
}

// Lo que sale una lista entera en una cadena, en la sucursal donde más conviene
export interface BasketShop {
  chainId: number;
  chain: string;
  isOnline: boolean;
  address: string | null;
  locality: string | null;
  lat: number | null;
  lng: number | null;
  km: number | null;
  // El total de lo que hay, contando las cantidades
  cents: number;
  // El precio de cada producto que tiene. El que falta, no lo vende.
  prices: Record<string, number>;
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

// A qué edad la gente pide arreglarlo, según los foros. No es cuánto dura.
export interface RepairAge {
  years: number;
  cases: number;
}

export interface ComparedDurable extends ComparedProduct {
  // Vacía si ahí no lo vende nadie: es el que se mira, con el precio de otra zona
  chain: string | null;
  // Años de vida útil: de la marca, si hay dato; si no, el promedio
  years: number | null;
  isBrandData: boolean;
  // No la midió ningún estudio: sale de la edad a la que se la lleva a arreglar
  isEstimate: boolean;
  // Sale de una tabla por tipo de producto: nadie lo midió
  isReference: boolean;
  sources: string | null;
  centsPerYear: number | null;
  // De 0 a 10, no son años
  durabilityScore: number | null;
  repairAge: RepairAge | null;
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
  // Lo normal en la categoría: por kilo, por año o, si no se sabe cuánto dura,
  // el precio. Contra esto se dice si uno conviene.
  typicalCents: number | null;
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
