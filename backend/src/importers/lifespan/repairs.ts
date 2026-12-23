// src/importers/lifespan/repairs.ts
import { parse } from 'csv-parse';
import type { Readable } from 'stream';
import { brandKey, cleanBrand } from '../shared/brand';

export interface RepairCount {
  category: string;
  // Vacío = todas las marcas juntas
  brand: string | null;
  cases: number;
  repaired: number;
}

// Categorías de Open Repair → las nuestras. Las que no están no se cargan.
const CATEGORIES: Record<string, string> = {
  Vacuum: 'Aspiradora',
  'Coffee maker': 'Cafetera',
  'Food processor': 'Procesadora',
  Laptop: 'Notebook',
  'Sewing machine': 'Máquina de coser',
  Toaster: 'Tostadora',
  Iron: 'Plancha',
  Kettle: 'Pava eléctrica',
  'Printer/scanner': 'Impresora',
  Mobile: 'Celular',
  // Open Repair junta televisores y monitores
  'Flat screen': 'Televisor',
  Tablet: 'Tablet',
  Headphones: 'Auriculares',
  'Hair dryer': 'Secador de pelo',
  Fan: 'Ventilador',
  'Aircon/dehumidifier': 'Aire acondicionado',
  'Desktop computer': 'Computadora de escritorio',
  'Games console': 'Consola de videojuegos',
  'Portable radio': 'Radio',
  'Hi-Fi separates': 'Equipo de audio',
  'Hi-Fi integrated': 'Equipo de audio',
  Lamp: 'Lámpara',
  'Power tool': 'Herramienta eléctrica',
  Projector: 'Proyector',
  'Digital compact camera': 'Cámara',
  'DSLR/video camera': 'Cámara',
};

// Los grandes vienen todos juntos y el detalle está en el idioma del taller
const LARGE: [RegExp, string][] = [
  [/micro.?(onde|wave)|mikrowelle|mikrobølge|magnetron/i, 'Microondas'],
  [/fridge|refrigerat|kühlschrank|koelkast|køleskab|réfrig/i, 'Heladera'],
  [/washing.?machine|waschmaschine|lave.?linge|vaskemaskine/i, 'Lavarropas'],
  [/dish.?washer|spülmaschine|lave.?vaisselle/i, 'Lavavajillas'],
  [/tumble.?dryer|wäschetrockner|s[eè]che.?linge/i, 'Secarropas'],
  [/\b(oven|hob|four|backofen)\b/i, 'Cocina y horno'],
  [/heater|radiat|heizlüfter/i, 'Calefactor'],
];

// Marcas mal escritas en miles de fichas
const SAME_BRAND = new Map([
  ['phillips', 'Philips'],
  ['lg electronics', 'LG'],
  ['iphone', 'Apple'],
]);

export function repairCategory(
  category: string,
  detail: string,
): string | null {
  if (category !== 'Large home electrical') return CATEGORIES[category] ?? null;
  return LARGE.find(([pattern]) => pattern.test(detail))?.[1] ?? null;
}

// Cuenta intentos de reparación y cuántos terminaron andando
export async function countRepairs(
  csv: Readable,
  minCasesPerBrand = 50,
): Promise<{ counts: RepairCount[]; rowsRead: number; lastDate: string }> {
  const counts = new Map<string, RepairCount>();
  const add = (category: string, brand: string | null, fixed: boolean) => {
    const key = `${category}/${brand === null ? '' : brandKey(brand)}`;
    const count = counts.get(key) ?? { category, brand, cases: 0, repaired: 0 };
    count.cases++;
    if (fixed) count.repaired++;
    counts.set(key, count);
  };

  let rowsRead = 0;
  let lastDate = '';
  const rows = csv.pipe(parse({ columns: true, relax_quotes: true }));
  for await (const row of rows as AsyncIterable<Record<string, string>>) {
    rowsRead++;
    if (row.event_date > lastDate) lastDate = row.event_date;
    const category = repairCategory(
      row.product_category,
      row.partner_product_category,
    );
    if (!category || row.repair_status === 'Unknown') continue;

    const fixed = row.repair_status === 'Fixed';
    add(category, null, fixed);
    const brand = cleanBrand(row.brand);
    if (brand) add(category, SAME_BRAND.get(brandKey(brand)) ?? brand, fixed);
  }

  return {
    // Con pocos casos el porcentaje de una marca no significa nada
    counts: [...counts.values()].filter(
      (count) => count.brand === null || count.cases >= minCasesPerBrand,
    ),
    rowsRead,
    lastDate,
  };
}
