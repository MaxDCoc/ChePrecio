export interface Place {
  // Vacío hasta que la persona elige: mientras, solo tiendas online
  point: {
    lat: number;
    lng: number;
    label: string;
    // Es donde está la persona, no una ciudad elegida: se mueve con ella
    isCurrent?: boolean;
  } | null;
  km: number;
}

export const DISTANCES = [2, 5, 10, 25];

export const NO_PLACE: Place = { point: null, km: 5 };

// Para quien no quiere dar su ubicación: el centro de cada ciudad
export const CITIES = [
  ['CABA, Centro', -34.6037, -58.3816],
  ['CABA, Belgrano', -34.5627, -58.4583],
  ['CABA, Caballito', -34.6187, -58.4421],
  ['CABA, Flores', -34.6286, -58.4643],
  ['Bahía Blanca', -38.7183, -62.2663],
  ['Bariloche', -41.1335, -71.3103],
  ['Catamarca', -28.4696, -65.7852],
  ['Comodoro Rivadavia', -45.8641, -67.4966],
  ['Córdoba', -31.4201, -64.1888],
  ['Corrientes', -27.4692, -58.8306],
  ['Formosa', -26.1849, -58.1731],
  ['Jujuy', -24.1858, -65.2995],
  ['La Plata', -34.9205, -57.9536],
  ['La Rioja', -29.4131, -66.8558],
  ['Lomas de Zamora', -34.7609, -58.4065],
  ['Mar del Plata', -38.0055, -57.5426],
  ['Mendoza', -32.8895, -68.8458],
  ['Morón', -34.6534, -58.6198],
  ['Neuquén', -38.9516, -68.0591],
  ['Paraná', -31.7319, -60.5238],
  ['Posadas', -27.3671, -55.8961],
  ['Quilmes', -34.7203, -58.2546],
  ['Resistencia', -27.4514, -58.9867],
  ['Río Gallegos', -51.623, -69.2168],
  ['Rosario', -32.9442, -60.6505],
  ['Salta', -24.7821, -65.4232],
  ['San Isidro', -34.4721, -58.5276],
  ['San Juan', -31.5375, -68.5364],
  ['San Luis', -33.2951, -66.3356],
  ['Santa Fe', -31.6333, -60.7],
  ['Santa Rosa', -36.6167, -64.2833],
  ['Santiago del Estero', -27.7951, -64.2615],
  ['Tucumán', -26.8083, -65.2176],
  ['Ushuaia', -54.8019, -68.303],
  ['Viedma', -40.8135, -62.9967],
].map(([label, lat, lng]) => ({ label, lat, lng })) as {
  label: string;
  lat: number;
  lng: number;
}[];
