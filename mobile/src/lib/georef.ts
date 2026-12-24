import { formatAddress } from './format';
import type { Place } from './place';

// Direcciones y localidades de todo el país, del servicio público del Estado:
// https://apis.datos.gob.ar/georef
const BASE = 'https://apis.datos.gob.ar/georef/api';
const MAX = 6;

export interface FoundPlace {
  point: NonNullable<Place['point']>;
  // "Rosario, Santa Fe": hay muchas calles con el mismo nombre
  detail: string;
}

interface Named {
  nombre: string | null;
}
export interface GeorefAnswer {
  direcciones?: {
    calle: Named;
    altura: { valor: number | string | null };
    localidad_censal: Named;
    provincia: Named;
    ubicacion: { lat: number | null; lon: number | null };
  }[];
  localidades?: {
    nombre: string;
    departamento: Named;
    provincia: Named;
    centroide: { lat: number; lon: number };
  }[];
}

const CABA = 'Ciudad Autónoma de Buenos Aires';

// Con un número es una dirección ("Corrientes 1234, Rosario"); sin número, una
// localidad ("Tandil")
export function placeSearchUrl(text: string): string {
  const [first, ...rest] = text.split(',').map((part) => part.trim());
  const town = rest.filter(Boolean).join(' ');
  const params: Record<string, string> = { max: String(MAX) };
  let path = 'localidades';
  if (/\d/.test(first)) {
    path = 'direcciones';
    params.direccion = first;
    if (/^(caba|capital|capital federal|c\.?a\.?b\.?a\.?)$/i.test(town)) {
      params.provincia = CABA;
    } else if (town) {
      params.localidad_censal = town;
    }
  } else {
    params.nombre = first;
  }
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `${BASE}/${path}?${query}`;
}

const joined = (...parts: (string | null)[]) =>
  [...new Set(parts.filter(Boolean))]
    .map((part) => (part === CABA ? 'CABA' : part))
    .join(', ');

export function readPlaces(answer: GeorefAnswer): FoundPlace[] {
  const places: FoundPlace[] = [];
  for (const one of answer.direcciones ?? []) {
    const { lat, lon } = one.ubicacion;
    const label = formatAddress(
      `${one.calle.nombre ?? ''} ${one.altura.valor ?? ''}`,
      null,
    );
    // Hay calles sin medir: no se sabe dónde cae ese número
    if (lat === null || lon === null || !label) continue;
    places.push({
      point: { lat, lng: lon, label },
      detail: joined(one.localidad_censal.nombre, one.provincia.nombre),
    });
  }
  for (const one of answer.localidades ?? []) {
    const { lat, lon } = one.centroide;
    places.push({
      point: { lat, lng: lon, label: one.nombre },
      detail: joined(one.departamento.nombre, one.provincia.nombre),
    });
  }
  // La misma cuadra viene dos veces cuando la calle tiene dos manos
  const seen = new Set<string>();
  return places.filter(({ point, detail }) => {
    const key = `${point.label}, ${detail}`;
    return !seen.has(key) && seen.add(key);
  });
}

export async function findPlaces(
  text: string,
  signal: AbortSignal,
): Promise<FoundPlace[]> {
  const response = await fetch(placeSearchUrl(text), { signal });
  if (!response.ok) throw new Error('No pudimos buscar esa dirección.');
  return readPlaces((await response.json()) as GeorefAnswer);
}
