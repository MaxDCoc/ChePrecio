// src/catalog/dates.ts

// Las promos cambian a la medianoche de acá, no a la del servidor
export function todayInArgentina(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());
}
