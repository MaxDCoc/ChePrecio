// src/catalog/sizes.ts

// Un televisor de 32" siempre sale menos por año que uno de 65": solo tiene
// sentido comparar tamaños parecidos. El tamaño se lee del nombre.
export interface SizeRule {
  // Cómo encontrarlo en el nombre, en minúsculas y sin acentos. Vacío si solo
  // hay que separar lo que es otro aparato.
  pattern: string | null;
  // Dónde empieza cada grupo
  limits: number[];
  labels: string[];
  // Lo que hace lo mismo pero es otro aparato: va en un grupo propio, al final
  other?: { pattern: string; label: string };
}

const LITERS = '([0-9]{2,3}) ?(?:l|lt|lts|litro|litros)\\M';

const RULES: Record<string, SizeRule> = {
  Televisor: {
    // Solo medidas que existen, para no leer el año o el modelo
    pattern:
      '(?:^|[^0-9.,])(19|2[0-9]|3[29]|4[0-9]|5[0-9]|6[05]|7[057]|8[2-6]|98|100)(?![0-9.,])',
    limits: [0, 36, 47, 54, 62],
    labels: ['Hasta 32"', '40" a 43"', '50"', '55" a 60"', '65" o más'],
  },
  Monitor: {
    pattern:
      '(?:^|[^0-9a-z.,])(1[5-9](?:[.,][0-9])?|2[0-9](?:[.,][0-9]{1,2})?|3[0-9](?:[.,][0-9])?|4[0-9])(?![0-9a-z.,])',
    limits: [0, 23, 26, 30],
    labels: ['Hasta 22"', '23" a 25"', '27" a 29"', '30" o más'],
  },
  Lavarropas: {
    pattern: '([0-9]{1,2}(?:[.,][0-9])?) ?k',
    limits: [0, 6.3, 8.3],
    labels: ['Hasta 6 kg', '6,5 a 8 kg', 'Más de 8 kg'],
    // Hay que pasar la ropa a mano, y salen la cuarta parte. No siempre lo
    // dicen: XPB y LSC son los modelos con los que se venden.
    other: {
      pattern: 'semi[ -]?auto|\\m(?:xpb|lsc)|columbia|mini lava|plegable',
      label: 'Semiautomáticos',
    },
  },
  Heladera: {
    pattern: LITERS,
    limits: [0, 150, 300, 400],
    labels: ['Hasta 150 l', '150 a 300 l', '300 a 400 l', 'Más de 400 l'],
  },
  Microondas: {
    pattern: LITERS,
    limits: [0, 22, 27],
    labels: ['Hasta 20 l', '23 a 25 l', '28 l o más'],
  },
  // Un caloventor sale la quinta parte que un tiro balanceado, y se pagan
  // distinto todos los meses
  Calefactor: twoKinds('Eléctricos', {
    // Los de gas no siempre lo dicen: a veces solo está la marca o las calorías
    pattern:
      '\\mgas\\M|multigas|garraf|kcal|[0-9] ?k?/?cal\\M|kc\\M|calorias|tiro|salida' +
      '|\\mtbu?\\M|\\mg/?[ne]\\M|chimenea|eskabe|coppens|volcan|emege|orbis|longvie' +
      '|\\mlena\\M|metavila|combustion|diesel',
    label: 'A gas o a leña',
  }),
  'Cocina y horno': twoKinds('Cocinas', {
    pattern: '^(?!.*cocina).*(horno|anafe|freidora)',
    label: 'Hornos y anafes',
  }),
  Aspiradora: twoKinds('Comunes', { pattern: '\\mrobot', label: 'Robots' }),
  'Aire acondicionado': twoKinds('Fijos', {
    pattern: 'portatil',
    label: 'Portátiles',
  }),
};

function twoKinds(label: string, other: SizeRule['other']): SizeRule {
  return { pattern: null, limits: [0], labels: [label], other };
}

export const findSizeRule = (category: string): SizeRule | null =>
  Object.hasOwn(RULES, category) ? RULES[category] : null;
