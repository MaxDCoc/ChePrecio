// src/importers/sepa/sepa-parser.ts
import { cleanText, textOrNull, toCents } from '../shared/text';

export interface SepaChain {
  comercio: number;
  bandera: number;
  name: string;
}

export interface SepaStore {
  bandera: number;
  sucursal: number;
  name: string;
  address: string | null;
  locality: string | null;
  province: string | null;
  lat: number | null;
  lng: number | null;
}

type Row = Record<string, string>;

// Archivos chicos (comercio y sucursales): se leen enteros
export function parseTable(text: string): Row[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    // Algunas cadenas meten saltos de línea adentro de una fila: si una
    // línea empieza con el separador, es la continuación de la anterior
    .replace(/\s*\n(?=\|)/g, '')
    .split('\n')
    .map((line) => line.replace(/\r$/, '').split('|'));
  const [header, ...rows] = lines;
  const names = header.map((name) => name.trim());
  // Los datos tienen id de comercio; el pie con la fecha, no
  return rows
    .filter((row) => row.length > 5 && /^\d+$/.test(row[0].trim()))
    .map((row) =>
      Object.fromEntries(names.map((name, i) => [name, row[i] ?? ''])),
    );
}

export function parseChains(text: string): SepaChain[] {
  return parseTable(text).map((row) => ({
    comercio: Number(row.id_comercio),
    bandera: Number(row.id_bandera),
    name: cleanText(row.comercio_bandera_nombre),
  }));
}

// La fecha real de los datos está al pie: "Última actualización: 2026-12-22T..."
// Puede ser anterior a la del archivo si la cadena no mandó nada nuevo.
export function parseDataDate(text: string): string | null {
  return /actualizaci[^:|\n]*:\s*(\d{4}-\d{2}-\d{2})T/i.exec(text)?.[1] ?? null;
}

export function parseStores(text: string): SepaStore[] {
  return parseTable(text).map((row) => {
    const lat = Number(row.sucursales_latitud || NaN);
    const lng = Number(row.sucursales_longitud || NaN);
    // Una ubicación fuera del país es un error de carga
    const located = lat > -56 && lat < -21 && lng > -74 && lng < -53;
    const street = `${row.sucursales_calle} ${row.sucursales_numero}`;
    return {
      bandera: Number(row.id_bandera),
      sucursal: Number(row.id_sucursal),
      name: cleanText(row.sucursales_nombre) || `Sucursal ${row.id_sucursal}`,
      address: textOrNull(street),
      locality: textOrNull(row.sucursales_localidad),
      province: textOrNull(row.sucursales_provincia),
      lat: located ? lat : null,
      lng: located ? lng : null,
    };
  });
}

export interface SepaPrice {
  bandera: number;
  sucursal: string;
  rawCode: string;
  // La cadena dice que el código es universal (hay que verificarlo)
  markedUniversal: boolean;
  name: string;
  brand: string;
  amount: string;
  unit: string;
  listCents: number;
  promo1Cents: number | null;
  promo1Text: string | null;
  promo2Cents: number | null;
  promo2Text: string | null;
}

const COLUMNS = 17;
// Por debajo de $10 no hay precios reales: son códigos de prueba y de caja
const MIN_CENTS = 1_000;

// 'skip' = no es una fila de datos. null = fila sin un precio usable.
export function parsePrice(line: string): SepaPrice | 'skip' | null {
  const row = line.split('|');
  if (row.length !== COLUMNS || row[0].endsWith('id_comercio')) return 'skip';

  const listCents = toCents(row[9]);
  if (listCents === null || listCents < MIN_CENTS) return null;
  const promo1 = parsePromo(row[13], row[14], listCents);
  const promo2 = parsePromo(row[15], row[16], listCents);
  return {
    bandera: Number(row[1]),
    sucursal: row[2],
    rawCode: row[3],
    markedUniversal: row[4] === '1',
    name: row[5],
    brand: row[8],
    amount: row[6],
    unit: row[7],
    listCents,
    promo1Cents: promo1?.cents ?? null,
    promo1Text: promo1?.text ?? null,
    promo2Cents: promo2?.cents ?? null,
    promo2Text: promo2?.text ?? null,
  };
}

// Cooperativa Obrera informa cuántas unidades le quedan a cada sucursal.
// Cambia todos los días aunque el precio sea el mismo.
const STOCK_LEFT = /\s+hasta agotar stock de \d+ unidades\.?/i;

// Una promo que no baja el precio no es una promo
function parsePromo(price: string, text: string, listCents: number) {
  if (price === '') return null;
  const cents = toCents(price);
  return cents !== null && cents < listCents
    ? {
        cents,
        text: textOrNull(text.replace(STOCK_LEFT, ' hasta agotar stock')),
      }
    : null;
}

// Jumbo, Disco y Vea agregan el envase al final: "Turrón ARCOR PAQ-25-gr."
const PACKAGE_SUFFIX = /\s+[A-Z]{3}-([\d.,]+)-([A-Za-z0-9]+)\s*\.?$/;

export function parseName(raw: string): string {
  const name = cleanText(raw);
  const suffix = PACKAGE_SUFFIX.exec(name);
  if (!suffix) return name;
  const base = name.slice(0, suffix.index);
  // Si el tamaño ya estaba en el nombre, no se repite
  return /\d\s*(ml|cc|cm3|lts?|l|grs?|g|kgs?|un)\b/i.test(base)
    ? base
    : `${base} ${suffix[1]} ${suffix[2]}`;
}
