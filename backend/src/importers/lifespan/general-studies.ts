// src/importers/lifespan/general-studies.ts

// Guía de estadísticas de residuos electrónicos de Naciones Unidas (UNITAR,
// 3.ª edición, 2026), tablas 2 y 22, columna EU-27. Publica dos parámetros por
// tipo de producto (forma y escala de Weibull); de ahí sale el promedio.
// [categoría, forma, escala, aclaración]
export const EWASTE_GUIDE: [string, number, number, string?][] = [
  ['Lavavajillas', 1.79, 17.13],
  ['Cocina y horno', 2.0, 19.35],
  ['Lavarropas', 1.85, 13.32],
  ['Secarropas', 2.58, 18.08],
  ['Calefactor', 2.0, 13.47, 'Incluye ventilación del hogar'],
  ['Heladera', 2.2, 16.71],
  ['Side By Side', 2.2, 16.71],
  ['Heladeras 1 Frío', 2.2, 16.71],
  ['Freezer', 1.28, 18.55],
  ['Aire acondicionado', 2.0, 20.6],
  ['Microondas', 2.07, 17.99],
  ['Plancha', 1.22, 7.97, 'Grupo: electrodomésticos chicos'],
  ['Ventilador', 1.22, 7.97, 'Grupo: electrodomésticos chicos'],
  ['Tostadora', 2.02, 11.02, 'Grupo: preparación de alimentos'],
  ['Procesadora', 2.02, 11.02, 'Grupo: preparación de alimentos'],
  ['Licuadora', 2.02, 11.02, 'Grupo: preparación de alimentos'],
  ['Cafetera', 1.18, 7.61, 'Grupo: agua caliente'],
  ['Pava eléctrica', 1.18, 7.61, 'Grupo: agua caliente'],
  ['Jarras y termos eléctricos', 1.18, 7.61, 'Grupo: agua caliente'],
  ['Aspiradora', 1.22, 10.59],
  ['Secador de pelo', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Planchitas de pelo', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Afeitadoras y cortapelos', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Afeitadoras', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Cortadoras y Afeitadoras', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Cortapelo', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Cortabarba', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Depiladoras', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Rizadores y Cepillo Alisador', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Cepillos Alisadores', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Cepillos Modeladores', 1.2, 8.09, 'Grupo: cuidado personal'],
  ['Computadora de escritorio', 1.8, 10.33],
  ['Notebook', 1.94, 8.76, 'Grupo: notebooks y tablets'],
  ['Tablet', 1.94, 8.76, 'Grupo: notebooks y tablets'],
  ['Impresora', 1.88, 9.31],
  ['Celular', 1.52, 5.62],
  ['Monitor', 2.3, 12.18],
  ['Monitores y proyectores', 2.3, 12.18],
  ['Auriculares', 1.3, 9.87, 'Grupo: electrónica chica'],
  ['Auriculares In Ear', 1.3, 9.87, 'Grupo: electrónica chica'],
  ['Auriculares On Ear', 1.3, 9.87, 'Grupo: electrónica chica'],
  ['Auriculares Over Ear', 1.3, 9.87, 'Grupo: electrónica chica'],
  ['Parlante', 1.13, 12.54],
  ['Televisor', 1.88, 10.95],
  ['Herramienta eléctrica', 1.77, 14.98],
  ['Consola de videojuegos', 1.14, 4.78],
];

// Asociación francesa HOP: años de uso promedio en Francia.
// [categoría, años, año del dato]
export const HOP_STUDY: [string, number, number][] = [
  ['Aspiradora', 4.9, 2025],
  ['Televisor', 7.5, 2024],
  ['Notebook', 6.2, 2024],
  ['Lavarropas', 8.1, 2024],
];

// Años que dura en manos de quien lo compró nuevo, según la encuesta nacional
// de hogares de Perú (ENAHO, 2008 a 2024), figura 4. Es el estudio más cercano
// a Argentina, pero sale de un modelo y todavía no pasó revisión de otros
// investigadores: no mide aparato por aparato.
// [categoría, años, aclaración]
export const PERU_STUDY: [string, number, string?][] = [
  ['Radio', 11.5],
  ['Televisor', 8.9],
  ['Equipo de audio', 10.1],
  ['Computadora de escritorio', 6.7, 'Grupo: computadoras'],
  ['Notebook', 6.7, 'Grupo: computadoras'],
  ['Plancha', 11.2],
  ['Licuadora', 11.3],
  ['Cocina y horno', 10.7],
  ['Heladera', 13.0],
  ['Lavarropas', 9.7],
  ['Microondas', 8.5],
];

// Promedio de una distribución de Weibull: escala × Γ(1 + 1/forma)
export function weibullMean(shape: number, scale: number): number {
  return scale * gamma(1 + 1 / shape);
}

// Función gamma (aproximación de Lanczos)
function gamma(z: number): number {
  const coefficients = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6150291621406, 12.507343278686905, -0.13857109526572012,
    9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  const x = z - 1;
  const t = x + coefficients.length - 0.5;
  const sum = coefficients.reduce(
    (acc, c, i) => acc + c / (x + i + 1),
    0.9999999999998099,
  );
  return Math.sqrt(2 * Math.PI) * t ** (x + 0.5) * Math.exp(-t) * sum;
}
