// src/importers/online/durables.ts
import { plainText } from '../shared/text';

export type CategoryKind = 'consumable' | 'durable';

interface Device {
  // Nuestra categoría
  name: string;
  // Cómo llaman las tiendas a esa categoría
  category: RegExp;
  // Palabras que tiene el nombre de un producto que es eso de verdad.
  // Se buscan en minúsculas y sin acentos.
  words: RegExp;
}

const DEVICES: Device[] = [
  {
    name: 'Lavarropas',
    category: /^lavarropas$|^lavasecarropas$/i,
    words: /lavarr?opa|lava ?seca|lavadora|torre de lavado|\blav\b/,
  },
  {
    name: 'Secarropas',
    category: /^secarropas$/i,
    words: /secarr?opa|secadora|centrifug|torre de lavado|\bsec\b/,
  },
  {
    name: 'Lavavajillas',
    category: /^lavavajillas$/i,
    words: /l(ava)? ?vajilla|\blvj/,
  },
  {
    name: 'Heladera',
    category: /^heladeras?$|^heladera (no frost|c[ií]clica)$/i,
    words:
      /^(?!.*(maquillaje|cosmetico|make ?up)).*(heladera|refrigerador|frigobar|side by side|\bhela?\b)/,
  },
  {
    name: 'Freezer',
    category: /^freezers?$/i,
    words: /free?zer|congelador|\bfree?\b/,
  },
  {
    name: 'Microondas',
    category: /^microondas$/i,
    words: /microon|\bmicr?o?\b/,
  },
  {
    name: 'Cocina y horno',
    category: /^cocinas$|^hornos( el[eé]ctricos| empotrables)?$/i,
    words: /cocina|horno|hornito|anafe|air ?fryer|freidora|\bcoc\b/,
  },
  {
    name: 'Aire acondicionado',
    category: /^aires? acondicionados?$/i,
    words: /aire|split|acondicionad|climatizador|\ba ?a\b|\d ?(fg|frig|btu)/,
  },
  {
    name: 'Ventilador',
    category: /^ventiladores( y climatizadores)?$/i,
    words: /ventilador|turbo|climatizador|circulador|\bvent\b/,
  },
  {
    name: 'Calefactor',
    category:
      /^calefacci[oó]n( el[eé]ctrica| a gas)?$|^estufas y caloventores$/i,
    words:
      /^(?!.*calefon).*(calefac|estufa|calov|convector|radiador|panel|tiro|salamandra|calora|garrafera|infrarroj|halogen|cuarzo|toallero|chimenea|\bcal\b)/,
  },
  {
    name: 'Aspiradora',
    category: /^aspiradoras( y barredoras)?$/i,
    words: /aspirador|robot|barredora|trapeador|lustra|vacuum|\basp\b/,
  },
  {
    name: 'Cafetera',
    category:
      /^cafeteras?( express| y molinillos)?$|^cafeteras? de (filtro|c[aá]psulas)$/i,
    words: /cafetera|espresso|expres|nespresso|dolce gusto|\bcaf\b/,
  },
  {
    name: 'Pava eléctrica',
    category: /^pavas? (y jarras )?el[eé]ctricas?$/i,
    words: /pava|jarra|hervidor|termo electrico|tetera/,
  },
  {
    name: 'Tostadora',
    category: /^tostadoras( y sandwicheras)?$/i,
    words: /tostador|sandwich|waff?l|panini|grill|\btost\b/,
  },
  {
    name: 'Procesadora',
    category: /^procesadoras( y mixers|, mixers y minipimers)?$/i,
    words:
      /procesador|mixer|minipimer|picador|batidora|rallador|\b(proc|pic)\b/,
  },
  {
    name: 'Licuadora',
    category: /^licuadoras( el[eé]ctricas)?$/i,
    words: /licuador|blender|\blicu?\b/,
  },
  {
    name: 'Plancha',
    category: /^planchas( y vaporizadores)?$/i,
    words: /plancha|vapor|steamer|\bpla\b/,
  },
  {
    name: 'Secador de pelo',
    category: /^secadore?s?( de pelo)?$/i,
    words: /secador|cepillo|styler|dryer|\bsec\b/,
  },
  {
    name: 'Televisor',
    category: /^televisores$|^(smart|led) tv$|^tv$/i,
    words: /televisor|\btv\b|\b[qo]?led\b/,
  },
  {
    name: 'Celular',
    category: /^celulares( libres| liberados)?$/i,
    words:
      /celular|smartphone|telefono|iphone|galaxy|\bmoto\b|motorola|redmi|^(?!.*(notebook|tablet)).*\d ?gb/,
  },
  {
    name: 'Notebook',
    category: /^notebooks?( gamers?| y pc)?$/i,
    words:
      /notebook|laptop|macbook|chromebook|omnibook|portatil|thinkpad|ideapad|vivobook|\bnb\b/,
  },
  {
    name: 'Tablet',
    category: /^tablets?$/i,
    words: /^(?!.*(grafica|dibujo)).*(tablet|ipad|\b(tab|pad)\b)/,
  },
  {
    name: 'Monitor',
    category: /^monitores( gamers?)?$/i,
    words: /monitor|\bmon\b|\d ?hz/,
  },
  {
    name: 'Impresora',
    category: /^impresoras?( .*)?$/i,
    words:
      /impresora|mult[a-z]*funcion|ecotank|laserjet|deskjet|smart tank|\bimp\b/,
  },
  {
    name: 'Auriculares',
    category: /^auriculares$/i,
    words: /auricular|audifono|headset|earbud|airpod|headphone|\b(buds|aur)\b/,
  },
  {
    name: 'Parlante',
    category: /^parlantes( port[aá]tiles)?$/i,
    words:
      /parlante|altavo[cz]|speaker|barra de sonido|soundbar|torre|bafle|subwoofer|minicomponente|\bparl\b/,
  },
  {
    name: 'Consola de videojuegos',
    category: /^consolas( de videojuegos)?$/i,
    words: /consola|playstation|\bps ?[2345]\b|xbox|nintendo|steam deck/,
  },
  {
    name: 'Herramienta eléctrica',
    category: /^herramientas el[eé]ctricas$/i,
    words:
      /taladro|amoladora|sierra|atornillador|agujereadora|lijadora|soldadora|compresor|martillo|pulidora|fresadora|caladora|hidrolavadora|pistola (?!encoladora)/,
  },
];

// Se venden en las mismas categorías pero no son el aparato
const ACCESSORY =
  /^(accesorio|repuesto|funda|soporte|base|cable|cargador|filtro|bolsa|adaptador|correa|vidrio|film|lapiz|control|manguera|organizador|estante|mesa|carrito|cubre|protector|tapa|bateria|fuente|modulo|teclado|mouse|joystick|juego|memoria|mochila|bolso|cartucho|toner|tinta|holder|stylus|bandeja|cabezal|estuche|canasta|canasto|tubo|deposito|rodillo|boquilla|carcasa|cepillo (barre|de aspiracion|rinconero|rodillo)|disco de)/;

// Un combo o un usado se publica con el código de barras del aparato nuevo,
// pero no cuesta lo mismo: compararlos sería engañar
const NOT_THE_SAME =
  /^(combo|kit|pack|set)\b|reacondicionad|refurbished|\busad[oa]s?\b/;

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
  /electro|tecno|hogar|bazar|jugue|textil|indument|calzado|ropa|moda|automotor|autos|blanco|mantel|camping|libreri|libros|deport|aire libre|tiempo libre|jardin|celular|mueble|herramient|construc|ferreter|decora|rodado|audio|video|inform|climatiz|ilumin|reloj|joya|instrumento|termotanque|linea (blanca|marron)/;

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
  return (
    DEVICES.some((device) => device.name === name) ||
    matchCategory([name]) !== null
  );
}

function matchCategory(path: string[]): string | null {
  if (CLEANING.test(path[0] ?? '') && path.length > 1) return null;
  if (path.some((name) => OTHER_THINGS.test(name))) return null;
  const last = path.at(-1) ?? '';
  return DEVICES.find((device) => device.category.test(last))?.name ?? null;
}

export type DeviceCheck = 'device' | 'something else' | 'not comparable';

// Las tiendas con vendedores externos ponen fundas en "Lavarropas" y
// bicicletas en "Celulares": se comprueba que el nombre diga lo que es
export function checkDevice(category: string, name: string): DeviceCheck {
  const text = plainText(name)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (NOT_THE_SAME.test(text)) return 'not comparable';
  if (ACCESSORY.test(text)) return 'something else';
  // "Lápiz para tablet" no es una tablet
  const [subject] = text.split(/ (?:para|p) /);
  const device = DEVICES.find((one) => one.name === category);
  return device?.words.test(subject) ? 'device' : 'something else';
}

// ¿Es algo que se consume o algo que dura? Lo dice la sección de la tienda.
export function sectionKind(section: string): CategoryKind {
  const text = plainText(section);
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
