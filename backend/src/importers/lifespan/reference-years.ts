// src/importers/lifespan/reference-years.ts

// Lo que ningún estudio midió: cuántos años se calcula que sirve cada tipo de
// producto. Son tablas para pagar cosas perdidas o rotas, no mediciones, así
// que la app lo dice. Todas las marcas llevan el mismo número: no sirve para
// decir cuál dura más.
export interface Reference {
  name: string;
  url: string;
  region: string;
  studyYear: number;
}

// Tabla del Consejo Nacional Mixto del gobierno de Canadá
const CANADA: Reference = {
  name: 'Tabla de vida útil del gobierno de Canadá',
  url: 'https://www.njc-cnm.gc.ca/directive/d110/v234/s588/en',
  region: 'Canadá',
  studyYear: 2026,
};
// Tabla de United Policyholders, una asociación de asegurados
const UNITED_STATES: Reference = {
  name: 'Tabla de asegurados de EE. UU. (United Policyholders)',
  url: 'https://uphelp.org/wp-content/uploads/2020/09/UP-Depreciation-Schedule.pdf',
  region: 'Estados Unidos',
  studyYear: 2012,
};

export const REFERENCES = [CANADA, UNITED_STATES];

interface ReferenceGroup {
  source: Reference;
  years: number;
  // El renglón de la tabla
  row: string;
  categories: string[];
}

// Las categorías son las de las tiendas, elegidas a mano mirando qué tienen
// adentro. Afuera las que mezclan cosas ("Bazar"), las que se gastan ("Pilas") y
// las que no son lo que dicen: en "Escritorio" hay veladores y en "Pinza", las de
// depilar. Tampoco las ollas: la tabla habla de acero y hierro, y acá casi todas
// son antiadherentes.
export const REFERENCE_YEARS: ReferenceGroup[] = [
  {
    source: CANADA,
    years: 10,
    row: 'Electrodomésticos',
    categories: [
      'Cocción',
      'Pequeños Electro',
      'Electro Pequeños',
      'Pequeños Electros de Cocina',
      'Más Pequeños Electrodomésticos',
      'Licuadoras, procesadoras y gasificadoras',
      'Batidoras y Licuadoras',
      'Batidoras',
      'Mixer',
      'Jugueras y exprimidores',
      'Exprimidores y Jugueras',
      'Freidoras',
      'Anafes',
      'Anafes Electricos',
      'Purificadores',
      'Calefones',
      'Termotanques',
      'Termotanques eléctricos',
      'Termotanques a gas',
      'Calefacción a leña',
      'Lavado y Secado',
      'Heladeras Cavas',
      'Cavas',
      'Exhibidoras',
      'Aires Portátiles',
      'Ventilador de Techo',
      'Ventilador de Mesa',
      'Humidificadores',
      'Máquina de coser',
    ],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Artículos personales',
    categories: ['Tensiómetros', 'Nebulizadores'],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Herramientas eléctricas',
    categories: [
      'Hidrolavadora',
      'Amoladora',
      'Atornillador',
      'Inalambrico',
      'Caladora',
      'Circular',
      'Compresor',
      'Pistola de Calor',
      'Grupo Electrogeno',
    ],
  },
  {
    source: CANADA,
    years: 20,
    row: 'Herramientas de mano',
    categories: [
      'Phillips',
      'Llaves Fijas',
      'Llaves Ajustables',
      'Martillo',
      'Alicate',
      'Tenazas',
      'Criquet',
      'Caja de Herramientas',
    ],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Herramientas de jardín y parrillas',
    categories: [
      'Bordeadora',
      'Cortadora Cesped',
      'Desmalezadora',
      'Motosierra',
      'Sierras',
      'Soplador',
      'Pala',
      'Rastrillo',
      'Parrillas',
    ],
  },
  {
    source: CANADA,
    years: 10,
    // Los de madera duran más, pero las tiendas no siempre dicen de qué son
    row: 'Muebles que no son de madera maciza',
    categories: [
      'Mesas',
      'Muebles De Living',
      'Muebles De Cocina y Comedor',
      'Muebles Interior',
      'Comedor',
      'Mesa de Luz',
      'Placares',
      'Sillas y banquetas',
      'Sillas Interior',
      'Sillas de Escritorio',
      'Banquetas',
      'Sillon',
    ],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Muebles de jardín de metal',
    categories: [
      'Sillas, reposeras y hamacas',
      'Reposeras',
      'Muebles de Exterior y Jardín',
    ],
  },
  {
    source: CANADA,
    years: 20,
    row: 'Colchón y sommier',
    categories: ['Colchones y sommiers'],
  },
  {
    source: CANADA,
    years: 15,
    row: 'Lámparas de mesa o de pie',
    categories: ['Lamparas/Velador', 'Colgantes'],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Sábanas, toallas, almohadas y textiles de cocina',
    categories: [
      'Sábanas y frazadas',
      'Ropa De Cama',
      'Toallas y toallones',
      'Textil Cocina',
      'Manteles y repasadores',
      'Individuales y Manteles',
      'Individuales',
      'Almohadas y almohadones',
      'Almohadones',
      'Almohada',
    ],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Vajilla y cerámica',
    categories: [
      'Vajilla',
      'Vajilla infantil',
      'Cubiertos y Vajilla',
      'Playo',
      'Hondo',
      'Postre',
      'Jarros y Tazas',
      'Jarros Mug',
      'Jarrones y Floreros',
    ],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Vasos y copas',
    categories: [
      'Vasos y copas',
      'Vasos',
      'Copa',
      'Vino',
      'Champagne',
      'Chopp',
    ],
  },
  {
    source: CANADA,
    years: 3,
    row: 'Muebles de jardín de plástico',
    categories: ['Mesas y juegos de jardín'],
  },
  {
    source: CANADA,
    years: 3,
    row: 'Cortinas de baño',
    categories: ['Cortinas y Protectores'],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Utensilios varios y de plástico',
    categories: [
      'Cubiertos y utensilios',
      'Herméticos, frascos y botellas',
      'Cajas y organizadores',
      'Organizadores',
      'Cestos y canastos',
      'Canastos y Cestos',
      'Canastos',
      'Cestos',
      'Baldes y herméticos',
      'Plasticos',
      'Contenedor',
      'Recipiente',
      'Ensaladera',
      'Escurridor de Vajilla',
      'Cubetera',
      'Cuchara',
      'Termo',
      'Botellas y Termos',
    ],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Artículos deportivos',
    categories: [
      'Rodado 12',
      'Monopatin',
      'Cascos',
      'Barras y Discos',
      'Carpas y bolsas de dormir',
      'Palos de Hockey',
      'Paletas de Paddle',
      'Patines',
      'Tablas de Barrenar',
    ],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Juguetes',
    categories: [
      'Muñecos y Muñecas',
      'Muñecas y Muñecos',
      'Bebes/Bebotes',
      'Figuras',
      'Figuras y Muñecos',
      'Peluches',
      'Autos y pistas de juguete',
      'Vehículos',
      'Vehículos y Pistas',
      'Vehiculos sin Radio Control',
      'Pistas y Lanzadores',
      'Lanzadores',
      'Bloque/Armado/Encastre',
      'Oficios',
      'Triciclos',
      'Autos a Pedal',
      'Espadas y Mano',
    ],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Juegos para chicos',
    categories: ['Juegos de mesa', 'Didacticos', 'Rompecabezas'],
  },
  {
    source: CANADA,
    years: 3,
    row: 'Juguetes electrónicos',
    categories: ['Vehiculos de Radio Control', 'Vehiculos a Bateria Niños'],
  },
  {
    source: CANADA,
    years: 2,
    row: 'Juguetes para los más chiquitos',
    categories: ['Juguetes para Bebés', 'Sonajeros', 'Andadores'],
  },
  {
    source: CANADA,
    years: 10,
    row: 'Valijas que no son de cuero',
    categories: ['Bolsos y valijas'],
  },
  {
    source: CANADA,
    years: 5,
    row: 'Carteras, billeteras y paraguas',
    categories: [
      'Carteras y Bolsos',
      'Bolsos y Carteras',
      'Mochilas',
      'Marroquinería',
      'Billeteras',
      'Paraguas',
    ],
  },
  {
    source: CANADA,
    years: 3,
    row: 'Zapatos, medias y ropa interior',
    categories: [
      'Calzado',
      'Calzado Mujer',
      'Calzado Hombre',
      'Ojotas',
      'Zuecos',
      'Ropa Interior',
      'Interiores, medias y pijamas',
      'Corpiños y Bombachas',
      'Slips',
      'Medias',
      'Medias, Panties y Soquetes',
      'Pijamas',
    ],
  },
  {
    source: CANADA,
    years: 2,
    row: 'Ropa de chicos',
    categories: [
      'Indumentaria Niños',
      'Indumentaria Bebés',
      'Indumentaria Escolar',
      'Trajes De Baño Niños',
      'Ropa Interior Niños',
    ],
  },
  {
    source: CANADA,
    years: 1,
    row: 'Zapatos de chicos',
    categories: ['Calzado Niños'],
  },
  {
    source: UNITED_STATES,
    years: 4,
    row: 'Ropa',
    categories: [
      'Indumentaria Hombre',
      'Indumentaria Mujer',
      'Pantalones y shorts',
      'Vestidos y Monos',
      'Musculosas y Bodys',
      'Tops',
      'Jeans',
      'Calzas',
    ],
  },
  {
    source: UNITED_STATES,
    years: 5,
    row: 'Cosas para el auto',
    categories: [
      'Cubiertas',
      'Neumáticos',
      'Neumáticos para auto',
      'Rodado 13',
      'Rodado 14',
      'Rodado 15',
    ],
  },
  {
    source: UNITED_STATES,
    years: 10,
    row: 'Electrónica',
    categories: [
      'Audio para Autos',
      'Equipos de sonido',
      'Barras de Sonido',
      'Parlantes de Base',
      'Proyector',
    ],
  },
];

const NAMES = new Set(REFERENCES.map(({ name }) => name));

// Si los años salen de una de estas tablas y no de un estudio
export const isReference = (sources: string | null): boolean =>
  sources !== null && NAMES.has(sources);
