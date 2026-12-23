// src/importers/sepa/sepa-chains.ts

// Nombres para mostrar. SEPA informa "Express" o "Market" a secas,
// o repite el mismo nombre en varias banderas.
const NAMES: Record<string, string> = {
  '2-1': 'La Anónima',
  '3-1': 'Full (Deheza)',
  '4-1': 'Estación Lima',
  '9-1': 'Vea',
  '9-2': 'Disco',
  '9-3': 'Jumbo',
  '10-1': 'Carrefour Hipermercado',
  '10-2': 'Carrefour Market',
  '10-3': 'Carrefour Express',
  '10-4': 'Carrefour Maxi',
  '13-1': 'Cooperativa Obrera',
  '15-1': 'Día',
  '20-1': 'La Agrícola Regional',
  '24-1': 'Simplicity',
  '24-2': 'Farmacity',
  '47-1': 'Unicoop',
};

export function chainName(
  comercio: number,
  bandera: number,
  reported: string,
): string {
  return NAMES[`${comercio}-${bandera}`] ?? reported;
}

// El mismo producto llega con un nombre por cadena y queda el primero.
// Van adelante las cadenas que escriben los nombres más completos.
const BEST_NAMES_FIRST = [10, 2, 13, 24, 9, 11, 15];

export function importOrder(comercio: number): number {
  const position = BEST_NAMES_FIRST.indexOf(comercio);
  return position === -1 ? BEST_NAMES_FIRST.length : position;
}
