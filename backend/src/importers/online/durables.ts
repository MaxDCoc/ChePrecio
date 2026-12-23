// src/importers/online/durables.ts
export type CategoryKind = 'consumable' | 'durable';

// Cómo nombran las tiendas a cada tipo de producto → nuestra categoría
const CATEGORIES: [RegExp, string][] = [
  [/^lavarropas$|^lavasecarropas$/i, 'Lavarropas'],
  [/^secarropas$/i, 'Secarropas'],
  [/^lavavajillas$/i, 'Lavavajillas'],
  [/^heladeras?$|^heladera (no frost|c[ií]clica)$/i, 'Heladera'],
  [/^freezers?$/i, 'Freezer'],
  [/^microondas$/i, 'Microondas'],
  [/^cocinas$|^hornos( el[eé]ctricos| empotrables)?$/i, 'Cocina y horno'],
  [/^aires? acondicionados?$/i, 'Aire acondicionado'],
  [/^ventiladores( y climatizadores)?$/i, 'Ventilador'],
  [
    /^calefacci[oó]n( el[eé]ctrica| a gas)?$|^estufas y caloventores$/i,
    'Calefactor',
  ],
  [/^aspiradoras( y barredoras)?$/i, 'Aspiradora'],
  [/^cafeteras?( express| y molinillos)?$/i, 'Cafetera'],
  [/^cafeteras? de (filtro|c[aá]psulas)$/i, 'Cafetera'],
  [/^pavas? (y jarras )?el[eé]ctricas?$/i, 'Pava eléctrica'],
  [/^tostadoras( y sandwicheras)?$/i, 'Tostadora'],
  [/^procesadoras( y mixers|, mixers y minipimers)?$/i, 'Procesadora'],
  [/^licuadoras( el[eé]ctricas)?$/i, 'Licuadora'],
  [/^planchas( y vaporizadores)?$/i, 'Plancha'],
  [/^secadore?s?( de pelo)?$/i, 'Secador de pelo'],
  [/^televisores$|^(smart|led) tv$|^tv$/i, 'Televisor'],
  [/^celulares( libres| liberados)?$/i, 'Celular'],
  [/^notebooks?( gamers?| y pc)?$/i, 'Notebook'],
  [/^tablets?$/i, 'Tablet'],
  [/^monitores( gamers?)?$/i, 'Monitor'],
  [/^impresoras( y scanners)?$/i, 'Impresora'],
  [/^auriculares$/i, 'Auriculares'],
  [/^parlantes( port[aá]tiles)?$/i, 'Parlante'],
  [/^consolas( de videojuegos)?$/i, 'Consola de videojuegos'],
  [/^herramientas el[eé]ctricas$/i, 'Herramienta eléctrica'],
];

// Donde el mismo nombre quiere decir otra cosa: cafeteras de aluminio,
// muebles de cocina, accesorios...
const OTHER_THINGS =
  /accesorio|repuesto|funda|mueble|bazar|supermercado|internacional|profesional|autos|no usar/i;

// En la sección de limpieza, "Lavavajillas" es el detergente
const CLEANING = /^(limpieza|lavadero)/i;

// Lo que se vende junto a los aparatos pero no es uno
const NOT_A_DEVICE =
  /accesorio|repuesto|cable|cartucho|toner|insumo|botella|bater[ií]as|niveles|tr[ií]pode|etiquetadora|plotter|3d|e-book|escritura|fijos|smartwatch/i;

const DURABLE_SECTIONS =
  /electro|tecno|hogar|bazar|jugue|textil|indument|calzado|ropa|moda|auto|libreri|libros|deport|aire libre|tiempo libre|jardin|celular|mueble|herramient|construc|ferreter|decora|rodado|audio|video|inform|climatiz|ilumin|reloj|joya|instrumento|termotanque|linea (blanca|marron)/;

// "Hogar y alimentos", "Nutrición y deportes": lo que se vende ahí se consume
const CONSUMABLE_SECTIONS = /aliment|nutric|bebida/;

export function findDurableCategory(path: string[]): string | null {
  const last = path.at(-1) ?? '';
  const exact = matchCategory(path);
  if (exact || NOT_A_DEVICE.test(last)) return exact;
  // En "Aires acondicionados / Split", qué es lo dice el nombre de arriba
  return matchCategory(path.slice(0, -1));
}

// ¿El nombre solo, sin mirar la ruta, es el de un aparato?
export function isDeviceName(name: string): boolean {
  return matchCategory([name]) !== null;
}

function matchCategory(path: string[]): string | null {
  if (CLEANING.test(path[0] ?? '') && path.length > 1) return null;
  if (path.some((name) => OTHER_THINGS.test(name))) return null;
  const last = path.at(-1) ?? '';
  return CATEGORIES.find(([pattern]) => pattern.test(last))?.[1] ?? null;
}

// ¿Es algo que se consume o algo que dura? Lo dice la sección de la tienda.
export function sectionKind(section: string): CategoryKind {
  const text = section
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return DURABLE_SECTIONS.test(text) && !CONSUMABLE_SECTIONS.test(text)
    ? 'durable'
    : 'consumable';
}

export interface CategoryNode {
  id: number;
  name: string;
  children: CategoryNode[];
}

// Las ramas del árbol de categorías que nos interesan, como "/16/85/".
// Si adentro hay otra que también sirve, se usa la de adentro: "Celulares"
// tiene "Celulares libres", pero también las fundas.
export function findDurableBranches(tree: CategoryNode[]): string[] {
  const walk = (node: CategoryNode, ids: string, path: string[]): string[] => {
    const here = [...path, node.name];
    const branch = `${ids}${node.id}/`;
    const inside = node.children.flatMap((child) => walk(child, branch, here));
    if (inside.length > 0) return inside;
    return matchCategory(here) ? [branch] : [];
  };
  return tree.flatMap((node) => walk(node, '/', []));
}

// Palabras con letras y números que no son un modelo: 1400RPM, 128GB, 2.5KG
const MEASURE =
  /^\d+([.,X]\d+)*(RPM|W|WATTS?|KG|G|L|LT|LTS|LITROS|ML|GB|TB|MM|CM|M|HZ|V|MAH|MP|K|BTU|F|FR|FG|FRIG|FRIGORIAS|PULGADAS|"|N|PZAS|EN\d)$/;

// El modelo de un electrodoméstico: PHLF64BN, SL-WM26I065...
export function findModel(name: string): string | null {
  const candidates = name
    .toUpperCase()
    .split(/[\s,()]+/)
    .filter((word) => !MEASURE.test(word))
    .map((word) => word.replace(/[^A-Z0-9]/g, ''))
    .filter(
      (word) =>
        word.length >= 6 &&
        (word.match(/[A-Z]/g)?.length ?? 0) >= 2 &&
        (word.match(/\d/g)?.length ?? 0) >= 2 &&
        !MEASURE.test(word),
    )
    .sort((a, b) => b.length - a.length);
  return candidates[0] ?? null;
}

// Un mismo modelo de celular o notebook se vende con distinta memoria:
// el modelo solo no alcanza para decir que es el mismo producto
const SEVERAL_VERSIONS = ['Celular', 'Notebook', 'Tablet'];

export function modelIsEnough(category: string): boolean {
  return !SEVERAL_VERSIONS.includes(category);
}
