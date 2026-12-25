import type { Department, SearchPage, SearchSort } from '@/api/types';
import { DEPARTMENTS } from './departments';
import { formatMoney } from './format';

// Lo que se eligió en la búsqueda avanzada. Vive en la dirección de la
// pantalla: volver atrás o compartir el enlace no pierde nada.
export interface Filters {
  text: string;
  department: Department | null;
  categories: number[];
  brands: number[];
  // Las cadenas de los locales elegidos
  chains: number[];
  // Unas sucursales en particular: mandan sobre el local y la distancia
  stores: number[];
  where: 'near' | 'online' | null;
  onlyOffers: boolean;
  // En centavos
  min: number | null;
  max: number | null;
  sort: SearchSort;
}

export const NO_FILTERS: Filters = {
  text: '',
  department: null,
  categories: [],
  brands: [],
  chains: [],
  stores: [],
  where: null,
  onlyOffers: false,
  min: null,
  max: null,
  sort: 'relevant',
};

// Saca los filtros y deja lo que se escribió y el orden
export const CLEAR: Partial<Filters> = {
  department: null,
  categories: [],
  brands: [],
  chains: [],
  stores: [],
  where: null,
  onlyOffers: false,
  min: null,
  max: null,
};

export const SORTS: { id: SearchSort; label: string }[] = [
  { id: 'relevant', label: 'Más relevantes' },
  { id: 'sold', label: 'Más vendidos' },
  { id: 'discount', label: 'Mayor descuento' },
  { id: 'lessDiscount', label: 'Menor descuento' },
  { id: 'cheap', label: 'Más barato' },
  { id: 'expensive', label: 'Más caro' },
  { id: 'unit', label: 'Más barato por kilo o litro' },
  { id: 'name', label: 'De la A a la Z' },
];

export const sortName = (sort: SearchSort) =>
  SORTS.find(({ id }) => id === sort)?.label ?? '';

type Address = Partial<Record<string, string | string[]>>;

// Alguien puede tocar la dirección a mano: lo que no se entiende se ignora
export function readFilters(address: Address): Filters {
  const read = (key: string) => {
    const value = address[key];
    return (Array.isArray(value) ? value[0] : value) ?? '';
  };
  const ids = (key: string) =>
    read(key)
      .split(',')
      .filter((id) => /^\d{1,9}$/.test(id))
      .map(Number);
  const pesos = (key: string) =>
    /^\d{1,9}$/.test(read(key)) ? Number(read(key)) * 100 : null;
  const where = read('donde');
  return {
    text: read('q').slice(0, 60),
    department: DEPARTMENTS.find(({ id }) => id === read('rubro'))?.id ?? null,
    categories: ids('categorias'),
    brands: ids('marcas'),
    chains: ids('locales'),
    stores: ids('sucursales'),
    where: where === 'cerca' ? 'near' : where === 'online' ? 'online' : null,
    onlyOffers: read('rebajado') === 'si',
    min: pesos('desde'),
    max: pesos('hasta'),
    sort: SORTS.find(({ id }) => id === read('orden'))?.id ?? 'relevant',
  };
}

// Lo que no se eligió queda vacío, para que no ensucie la dirección
export function toAddress(filters: Filters) {
  const list = (ids: number[]) => ids.join(',') || undefined;
  const pesos = (cents: number | null) =>
    cents === null ? undefined : String(Math.round(cents / 100));
  return {
    q: filters.text || undefined,
    rubro: filters.department ?? undefined,
    categorias: list(filters.categories),
    marcas: list(filters.brands),
    locales: list(filters.chains),
    sucursales: list(filters.stores),
    donde:
      filters.where === 'near'
        ? 'cerca'
        : filters.where === 'online'
          ? 'online'
          : undefined,
    rebajado: filters.onlyOffers ? 'si' : undefined,
    desde: pesos(filters.min),
    hasta: pesos(filters.max),
    orden: filters.sort === 'relevant' ? undefined : filters.sort,
  };
}

// Lo que se le pide al servidor
export function toParams(filters: Filters) {
  const list = (ids: number[]) => ids.join(',') || undefined;
  return {
    search: filters.text.length >= 2 ? filters.text : undefined,
    department: filters.department ?? undefined,
    categories: list(filters.categories),
    brands: list(filters.brands),
    chains: list(filters.chains),
    stores: list(filters.stores),
    where: filters.where ?? undefined,
    offers: filters.onlyOffers ? 'yes' : undefined,
    min: filters.min ?? undefined,
    max: filters.max ?? undefined,
    sort: filters.sort,
  };
}

export const hasPrice = ({ min, max }: Filters) => min !== null || max !== null;

// Cuántos filtros hay puestos. El texto y el orden no son filtros.
export const countFilters = (filters: Filters) =>
  Number(filters.department !== null) +
  Number(filters.categories.length > 0) +
  Number(filters.brands.length > 0) +
  Number(filters.chains.length > 0) +
  Number(filters.stores.length > 0) +
  Number(filters.where !== null) +
  Number(filters.onlyOffers) +
  Number(hasPrice(filters));

// Sin nada elegido no hay nada que mostrar: se ven los rubros
export const isEmptySearch = (filters: Filters) =>
  filters.text.length < 2 &&
  filters.sort === 'relevant' &&
  countFilters(filters) === 0;

export const toggleAll = (ids: number[], some: number[]) =>
  some.every((id) => ids.includes(id))
    ? ids.filter((id) => !some.includes(id))
    : [...new Set([...ids, ...some])];

export interface PriceRange {
  label: string;
  min: number | null;
  max: number | null;
}

// Tres precios para elegir de un toque, según lo que hay: "hasta $ 2.700"
export function priceRanges(marks: SearchPage['priceMarks']): PriceRange[] {
  const [low, high] = marks.map(roundPrice);
  if (!low || !high || low >= high) return [];
  return [
    { label: `Hasta ${formatMoney(low)}`, min: null, max: low },
    {
      label: `${formatMoney(low)} a ${formatMoney(high)}`,
      min: low,
      max: high,
    },
    { label: `Más de ${formatMoney(high)}`, min: high, max: null },
  ];
}

// A dos cifras: $ 2.690 queda en $ 2.700
function roundPrice(cents: number): number {
  const pesos = cents / 100;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(pesos)) - 1);
  return Math.round(pesos / step) * step * 100;
}

export function describePrice({ min, max }: Pick<Filters, 'min' | 'max'>) {
  if (min !== null && max !== null) {
    return `${formatMoney(min)} a ${formatMoney(max)}`;
  }
  if (max !== null) return `Hasta ${formatMoney(max)}`;
  return min !== null ? `Desde ${formatMoney(min)}` : 'Precio';
}
