// src/catalog/clubs.ts
import type { Club } from './catalog.types';

// Los clubes de descuentos. El nombre es también el del medio de pago con el
// que se guardan sus promos, y el que aparece en el texto de sus precios.
export const CLUBS = {
  miCarrefour: {
    name: 'Mi Carrefour',
    shop: 'Carrefour',
    isFree: true,
    about: 'Precios especiales en cientos de productos y descuentos por día.',
    url: 'https://www.micarrefour.com.ar',
    hasPrices: true,
  },
  masClub: {
    name: 'MasClub',
    shop: 'Changomás',
    isFree: true,
    about: 'Descuento en toda la compra algunos días, mostrando el DNI.',
    url: 'https://www.masclub.com.ar',
    hasPrices: true,
  },
  coto: {
    name: 'Comunidad Coto',
    shop: 'Coto',
    isFree: true,
    about: 'Descuentos por producto con solo decir tu DNI en la caja.',
    url: 'https://www.coto.com.ar/comunidad',
    hasPrices: true,
  },
  laNacion: {
    name: 'Club La Nación',
    shop: null,
    isFree: false,
    about: 'Descuentos en Carrefour y otros comercios para suscriptores.',
    url: 'https://club.lanacion.com.ar',
    hasPrices: true,
  },
  seniors: {
    name: 'Jubilados y ANSES',
    shop: null,
    isFree: true,
    about: 'Para mayores de 60 o si cobrás una prestación de ANSES.',
    url: null,
    hasPrices: true,
  },
  jumboPrime: {
    name: 'Jumbo Prime',
    shop: null,
    isFree: false,
    about: 'Rebajas todas las semanas en Jumbo y en Disco. Se paga por mes.',
    url: 'https://www.jumbo.com.ar/eventos/descuentos-jumbo-prime',
    hasPrices: true,
  },
  dia: {
    name: 'Club Día',
    shop: 'Día',
    isFree: true,
    about: 'Cupones distintos para cada persona, en la app de Día.',
    url: 'https://clubdia.supermercadosdia.com.ar',
    hasPrices: false,
  },
  jumbo: {
    name: 'Jumbo Más',
    shop: 'Jumbo',
    isFree: true,
    about: 'Beneficios con tu DNI, que se ven al entrar con tu cuenta.',
    url: 'https://www.jumbomas.com.ar',
    hasPrices: false,
  },
} as const satisfies Record<string, Club>;

// De qué club es un precio: "Socios de Mi Carrefour: 20% de descuento"
export function findClub(offerText: string | null): string | null {
  if (!offerText) return null;
  const club = Object.values(CLUBS).find(({ name }) =>
    offerText.includes(name),
  );
  return club?.name ?? null;
}
