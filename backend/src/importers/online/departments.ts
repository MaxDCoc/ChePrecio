import type { Department } from '../../catalog/catalog.types';
import { plainText } from '../shared/text';

// Cada tienda arma sus secciones a su manera: acá se llevan a las nuestras.
// Se mira de arriba para abajo y gana la primera que coincide.
const SECTIONS: [Department, RegExp][] = [
  ['mascotas', /mascota|\bperros?\b|\bgatos?\b/],
  [
    'ropa',
    /textil|indument|calzado|moda|\bropa interior\b|marroquineria|lenceria/,
  ],
  ['bebes', /\bbebes?\b|maternidad|panales|mamadera|chupete|tetina|mordillo/],
  ['juguetes', /jugue|libreria|libros|cotillon|muneca|puzzle|rompecabezas/],
  [
    'farmacia',
    /farmacia|medicament|receta|\bsalud\b|ortoped|primeros auxilios|suplement|nutricion|optica|bienestar|insumos medicos|cuidado (de|del) adulto|vitamin|sexual|pedico/,
  ],
  [
    'tecnologia',
    /tecno|informatic|celular|telefon|\baudio\b|\btv\b|televis|linea marron|gaming|notebook|electronica|camaras/,
  ],
  [
    'electro',
    /electro|linea blanca|climatizacion|lavado$|heladeras|^cocinas|calefaccion|termotanque/,
  ],
  ['deportes', /deport|camping|fitness|rodados|piletas|pelotas|pesas/],
  [
    'herramientas',
    /automotor|\bautos\b|ferreter|herramient|pintur|construccion/,
  ],
  [
    'perfumeria',
    /perfum|fragancia|maquillaj|capilar|cabello|\bpiel\b|dermo|cuidado|belleza|higiene|desodorantes$|jabones$|proteccion femenina|depilacion|estetica|\bunas\b|afeitado|oral|bucal|\bdental\b|tratamiento|solares|coloracion/,
  ],
  [
    'hogar',
    /hogar|bazar|deco|mueble|jardin|blanco|iluminacion|aire libre|patio|cocina|bano|dormitorio|organizacion|eventos|navidad|adornos|velas|regal|pilas|lamparas/,
  ],
  [
    'limpieza',
    /limpieza|lavandina|lavavajilla|detergente|lavado de|cuidado de la ropa|desodorantes de ambiente|insecticida|trapo|papeles|desinfec/,
  ],
  ['bebidas', /bebida|vinos?|cerveza|gaseosa|aguas|jugos/],
  [
    'frescos',
    /fresco|congelad|lacteo|carnes?|carnicer|fiambr|queso|verdu|fruta|fruter|panader|pescad|rotiser|pastas?|granja|huevo|pollo|embutido|porcino|helad|menudencia|elaborad|formados|leches?$|yogur/,
  ],
  [
    'almacen',
    /almacen|desayuno|merienda|kiosco|golosina|reposter|sin gluten|dietetica|aliment|galletit|infusion|yerba|cafe|cereal|azucar|endulzante|mermelada|budin|navidenas|chocolate|alfajor|caramelo|snack|papas fritas|garrapinada|turron|pan dulce/,
  ],
];

// Secciones que mezclan de todo: manda la de adentro
const MIXED =
  /^(hogar|electro|limpieza y hogar|cuidado personal|perfumeria y farmacia|bazar y mascotas|jugueteria y libreria|deportes|aire libre|salud y|nutricion|desayuno|varios|mas cat|navidad|eventos|infantiles|regaleria|farmacia|accesorios farm|panaderia$|textil nino)/;

// Lo que es siempre así, diga lo que diga la sección de afuera
const FIRST: [Department, RegExp][] = [
  ['limpieza', /cuidado (de la|del) (ropa|hogar)/],
  ['perfumeria', /^cuidado personal$|accesorios de belleza/],
  ['limpieza', /^banos y cocinas$/],
  ['electro', /^cuidado personal y salud$/],
  ['almacen', /^pastas secas$/],
  ['frescos', /^leches?$/],
];

// Nuestras categorías de aparatos
const DEVICES: Record<string, Department> = {
  Televisor: 'tecnologia',
  Celular: 'tecnologia',
  Notebook: 'tecnologia',
  Tablet: 'tecnologia',
  Monitor: 'tecnologia',
  Impresora: 'tecnologia',
  Auriculares: 'tecnologia',
  Parlante: 'tecnologia',
  'Consola de videojuegos': 'tecnologia',
  'Herramienta eléctrica': 'herramientas',
};

export function findDepartment(
  path: string[],
  device: string | null,
): Department | null {
  if (device) return DEVICES[device] ?? 'electro';
  const [top = '', inner = ''] = path.map(plainText);
  // "Bebés y niños / Juguetería" son muñecas, no pañales
  if (/bebe/.test(top) && /jug[ua]e/.test(inner)) return 'juguetes';
  const order = MIXED.test(top) ? [inner, top] : [top, inner];
  for (const section of order) {
    const found = [...FIRST, ...SECTIONS].find(([, words]) =>
      words.test(section),
    );
    if (found) return found[0];
  }
  return null;
}
