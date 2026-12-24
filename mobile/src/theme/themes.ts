import type { ImageSourcePropType } from 'react-native';

export type LightKey = 'claro' | 'h78' | 'h86' | 'h98' | 'h06' | 'h22' | 'h26';
export type DarkKey = 'oscuro' | 'a86' | 'a94' | 'a98' | 'a06' | 'a22' | 'a26';
export type ThemeKey = LightKey | DarkKey;

export interface Colors {
  bg: string;
  card: string;
  // El borde de las tarjetas: de noche las separa del fondo
  cardLine: string;
  ink: string;
  soft: string;
  line: string;
  // El encabezado y las ofertas
  brand: string;
  brand2: string;
  onBrand: string;
  onHead: string;
  logo1: string;
  logo2: string;
  sun: string;
  onSun: string;
  // La puerta "Para rato"
  door: string;
  onDoor: string;
  doorBar: string;
  doorLine: string;
  nav: string;
  navSoft: string;
  navOn: string;
  field: string;
  fieldInk: string;
  fieldSoft: string;
  fieldLine: string;
  // Lo que va detrás de una foto, para que el producto se vea bien de noche
  plate: string;
  // El banderín de los descuentos
  sale: string;
  onSale: string;
  good: string;
  goodSoft: string;
  fair: string;
  fairSoft: string;
  bad: string;
  badSoft: string;
  veil: string;
}

// Una franja horizontal, del 0 al 100 % de la altura
export type Band = [color: string, from: number, to: number];

export interface Theme {
  key: ThemeKey;
  isDark: boolean;
  name: string;
  // "Titular", "Suplente" o lo que lo describe
  kind: string;
  about: string;
  // La camiseta. Los dos estándar llevan el ícono de la app.
  shirt: ImageSourcePropType | null;
  // El color que la distingue, para colgarla en la percha
  hanger: string;
  colors: Colors;
  // El cuello: la tira de arriba, debajo de la hora del teléfono
  collar: string | null;
  // El puño: la cinta que cierra las ofertas
  ribbon: { height: number; bands: Band[] };
}

const flag: Band[] = [
  ['#74ACDF', 0, 33.4],
  ['#FFFFFF', 33.3, 66.7],
  ['#74ACDF', 66.6, 100],
];

const DAY = {
  card: '#FFFFFF',
  cardLine: 'transparent',
  sun: '#FFB91F',
  onSun: '#13235B',
  doorLine: 'transparent',
  nav: '#FFFFFF',
  field: '#FFFFFF',
  fieldLine: 'transparent',
  plate: '#FFFFFF',
  good: '#0B6B3A',
  goodSoft: '#DCF3E3',
  fair: '#6B4A00',
  fairSoft: '#FFF0C7',
  bad: '#A32E14',
  badSoft: '#FCE3DB',
  veil: 'rgba(10, 8, 30, 0.5)',
};
const NIGHT = {
  sun: '#FFB91F',
  onSun: '#13235B',
  cardLine: 'rgba(255, 255, 255, 0.08)',
  onBrand: '#FFFFFF',
  logo2: '#FFFFFF',
  doorLine: 'transparent',
  fieldLine: 'rgba(255, 255, 255, 0.2)',
  plate: '#F4F7FD',
  good: '#8BEBB9',
  goodSoft: 'rgba(139, 235, 185, 0.16)',
  fair: '#FFDB8A',
  fairSoft: 'rgba(255, 219, 138, 0.16)',
  bad: '#FFC0AE',
  badSoft: 'rgba(255, 192, 174, 0.16)',
  veil: 'rgba(0, 0, 0, 0.6)',
};

type Shared = keyof typeof DAY | keyof typeof NIGHT;
// Lo que repite otro color, si el tema no dice otra cosa
type Derived =
  'onHead' | 'navSoft' | 'navOn' | 'fieldInk' | 'fieldSoft' | 'sale' | 'onSale';
type Given = Omit<Colors, Shared | Derived> & Partial<Colors>;

function colorsOf(isDark: boolean, given: Given): Colors {
  const base = { ...(isDark ? NIGHT : DAY), ...given } as Colors;
  return {
    ...base,
    onHead: given.onHead ?? base.onBrand,
    navSoft: given.navSoft ?? base.soft,
    navOn: given.navOn ?? base.ink,
    fieldInk: given.fieldInk ?? base.ink,
    fieldSoft: given.fieldSoft ?? base.soft,
    // De noche, un banderín claro; de día, uno oscuro
    sale: given.sale ?? (isDark ? base.logo1 : base.ink),
    onSale: given.onSale ?? (isDark ? base.bg : '#FFFFFF'),
  };
}

interface Definition extends Omit<Theme, 'key' | 'isDark' | 'colors'> {
  colors: Given;
}

const light = (key: LightKey, { colors, ...rest }: Definition): Theme => ({
  key,
  isDark: false,
  ...rest,
  colors: colorsOf(false, colors),
});
const dark = (key: DarkKey, { colors, ...rest }: Definition): Theme => ({
  key,
  isDark: true,
  ...rest,
  colors: colorsOf(true, colors),
});

export const LIGHT_THEMES: Theme[] = [
  light('claro', {
    name: 'Estándar',
    kind: 'La bandera',
    about: 'Celeste, blanco y el sol de 32 rayos.',
    shirt: null,
    hanger: '#74ACDF',
    collar: null,
    ribbon: { height: 10, bands: flag },
    colors: {
      bg: '#F0F5FC',
      ink: '#13235B',
      soft: '#4F5F8E',
      line: '#D5E1F3',
      brand: '#74ACDF',
      brand2: '#80B5E4',
      onBrand: '#13235B',
      logo1: '#FFFFFF',
      logo2: '#13235B',
      door: '#13235B',
      onDoor: '#FFFFFF',
      doorBar: '#FFB91F',
    },
  }),
  light('h78', {
    name: 'Argentina 1978',
    kind: 'Titular',
    about: 'La de la primera Copa del Mundo, en casa.',
    shirt: require('../../assets/camisetas/h78.webp') as ImageSourcePropType,
    hanger: '#5E9FEC',
    collar: '#FFFFFF',
    ribbon: {
      height: 15,
      bands: [
        ['#FFFFFF', 0, 40],
        ['#15171E', 40, 100],
      ],
    },
    colors: {
      bg: '#F2F6FC',
      ink: '#0F1830',
      soft: '#49577A',
      line: '#D3E1F5',
      brand: '#5E9FEC',
      brand2: '#9CC7F8',
      onBrand: '#0F1830',
      logo1: '#0B3C80',
      logo2: '#0F1830',
      door: '#5E9FEC',
      onDoor: '#0F1830',
      doorBar: '#0F1830',
    },
  }),
  light('h86', {
    name: 'México 1986',
    kind: 'Titular',
    about: 'La de la segunda copa, con Maradona.',
    shirt: require('../../assets/camisetas/h86.webp') as ImageSourcePropType,
    hanger: '#CFE7FE',
    collar: '#FFFFFF',
    ribbon: { height: 12, bands: [['#FFFFFF', 0, 100]] },
    colors: {
      bg: '#D9ECFE',
      ink: '#103463',
      soft: '#3F5A7D',
      line: '#BBD9F5',
      brand: '#BBDDFC',
      brand2: '#D9ECFE',
      onBrand: '#103463',
      logo1: '#1D6DC0',
      logo2: '#103463',
      door: '#FFFFFF',
      onDoor: '#103463',
      doorBar: '#3E97E8',
    },
  }),
  light('h98', {
    name: 'Francia 1998',
    kind: 'Titular',
    about: 'La de Batistuta, con el cuello negro.',
    shirt: require('../../assets/camisetas/h98.webp') as ImageSourcePropType,
    hanger: '#15171E',
    collar: '#15171E',
    ribbon: {
      height: 14,
      bands: [
        ['#D9A93A', 0, 26],
        ['#15171E', 26, 100],
      ],
    },
    colors: {
      bg: '#ECEEF2',
      ink: '#15171E',
      soft: '#4C525E',
      line: '#D5DAE2',
      brand: '#74B6F6',
      brand2: '#B5D9FA',
      onBrand: '#15171E',
      onHead: '#FFFFFF',
      logo1: '#8CC8F8',
      logo2: '#FFFFFF',
      door: '#15171E',
      onDoor: '#FFFFFF',
      doorBar: '#FFB91F',
    },
  }),
  light('h06', {
    name: 'Alemania 2006',
    kind: 'Titular',
    about: 'La del golazo de Maxi Rodríguez a México.',
    shirt: require('../../assets/camisetas/h06.webp') as ImageSourcePropType,
    hanger: '#EBC461',
    collar: '#15171E',
    ribbon: {
      height: 16,
      bands: [
        ['#D9A93A', 0, 62],
        ['#FFFFFF', 62, 76],
        ['#D9A93A', 76, 100],
      ],
    },
    colors: {
      bg: '#FBF3DD',
      ink: '#2A2009',
      soft: '#6A5A33',
      line: '#EADDB8',
      brand: '#A6D0F4',
      brand2: '#FFF5DC',
      onBrand: '#2A2009',
      logo1: '#7A5200',
      logo2: '#2A2009',
      door: '#2A2009',
      onDoor: '#FFF6DC',
      doorBar: '#EBC461',
    },
  }),
  light('h22', {
    name: 'Qatar 2022',
    kind: 'Titular',
    about: 'La de la tercera, con Messi.',
    shirt: require('../../assets/camisetas/h22.webp') as ImageSourcePropType,
    hanger: '#E4E9F0',
    collar: '#111318',
    ribbon: { height: 12, bands: [['#111318', 0, 100]] },
    colors: {
      bg: '#FFFFFF',
      card: '#EFF5FB',
      ink: '#111318',
      soft: '#525762',
      line: '#DCE3EC',
      brand: '#FFFFFF',
      brand2: '#A9D5FB',
      onBrand: '#111318',
      logo1: '#0F5AA3',
      logo2: '#111318',
      door: '#B5DBFC',
      onDoor: '#111318',
      doorBar: '#111318',
      nav: '#111318',
      navSoft: '#C3C8D2',
      navOn: '#FFFFFF',
      fieldLine: '#111318',
    },
  }),
  light('h26', {
    name: 'Mundial 2026',
    kind: 'Titular',
    about: 'La que homenajea a las tres campeonas.',
    shirt: require('../../assets/camisetas/h26.webp') as ImageSourcePropType,
    hanger: '#1B2A66',
    collar: '#1B2A66',
    ribbon: {
      height: 16,
      bands: [
        ['#1B2A66', 0, 40],
        ['#8CCBF5', 40, 60],
        ['#1B2A66', 60, 100],
      ],
    },
    colors: {
      bg: '#E6EBF8',
      ink: '#1B2A66',
      soft: '#4B5788',
      line: '#CBD5EE',
      brand: '#8CC6F1',
      brand2: '#5BA6E6',
      onBrand: '#1B2A66',
      logo1: '#0D3F7A',
      logo2: '#1B2A66',
      door: '#1B2A66',
      onDoor: '#FFFFFF',
      doorBar: '#8CCBF5',
    },
  }),
];

export const DARK_THEMES: Theme[] = [
  dark('oscuro', {
    name: 'Estándar',
    kind: 'La bandera, de noche',
    about: 'Azul noche con el celeste y el sol encendidos.',
    shirt: null,
    hanger: '#24348C',
    collar: null,
    ribbon: { height: 10, bands: flag },
    colors: {
      bg: '#0A1130',
      card: '#161F49',
      field: '#0C1439',
      nav: '#111A40',
      ink: '#F0F4FF',
      soft: '#A9B6E0',
      line: '#28326A',
      brand: '#18256A',
      brand2: '#1F2D79',
      logo1: '#A9D3F5',
      door: '#8CC3F0',
      onDoor: '#0F1B49',
      doorBar: '#0F1B49',
    },
  }),
  dark('a86', {
    name: 'México 1986',
    kind: 'Suplente',
    about: 'La de los dos goles de Maradona a Inglaterra.',
    shirt: require('../../assets/camisetas/a86.webp') as ImageSourcePropType,
    hanger: '#C1D0FF',
    collar: '#FFFFFF',
    ribbon: { height: 14, bands: [['#FFFFFF', 0, 100]] },
    colors: {
      bg: '#0A2390',
      card: '#1433B4',
      field: '#0A2390',
      nav: '#071A6E',
      ink: '#FFFFFF',
      soft: '#C3D1FF',
      line: '#2A4BCB',
      brand: '#1546DE',
      brand2: '#2F63F2',
      logo1: '#D3E2FF',
      door: '#FFFFFF',
      onDoor: '#0A2390',
      doorBar: '#1546DE',
    },
  }),
  dark('a94', {
    name: 'Estados Unidos 1994',
    kind: 'Suplente',
    about: 'La de los rombos negros al costado.',
    shirt: require('../../assets/camisetas/a94.webp') as ImageSourcePropType,
    hanger: '#343B52',
    collar: '#0B0D14',
    ribbon: { height: 40, bands: [['#1238D6', 0, 100]] },
    colors: {
      bg: '#0B0D14',
      card: '#0B0D14',
      cardLine: '#3D5CE0',
      field: '#1B1F2D',
      nav: '#05060B',
      ink: '#F3F5FC',
      soft: '#B4BBD2',
      line: '#2A3046',
      brand: '#1238D6',
      brand2: '#0C2AA8',
      logo1: '#A9D3F5',
      door: '#1238D6',
      onDoor: '#FFFFFF',
      doorBar: '#FFB91F',
    },
  }),
  dark('a98', {
    name: 'Francia 1998',
    kind: 'Suplente',
    about: 'La de los penales contra Inglaterra.',
    shirt: require('../../assets/camisetas/a98.webp') as ImageSourcePropType,
    hanger: '#8CC8F6',
    collar: '#8CC8F6',
    ribbon: {
      height: 18,
      bands: [
        ['#8CC8F6', 0, 50],
        ['#FFFFFF', 50, 82],
        ['#D9A93A', 82, 100],
      ],
    },
    colors: {
      bg: '#04051F',
      card: '#0D0F47',
      cardLine: '#3F63A8',
      field: '#8CC8F6',
      fieldLine: '#8CC8F6',
      fieldInk: '#0A0B47',
      fieldSoft: '#1C2A63',
      nav: '#8CC8F6',
      navSoft: '#23316C',
      navOn: '#04051F',
      ink: '#F2F7FF',
      soft: '#B0C6EA',
      line: '#232C6B',
      brand: '#08093C',
      brand2: '#0D0F52',
      logo1: '#8CC8F6',
      door: '#8CC8F6',
      onDoor: '#0A0B47',
      doorBar: '#0A0B47',
    },
  }),
  dark('a06', {
    name: 'Alemania 2006',
    kind: 'Suplente',
    about: 'La del primer gol de Messi en un Mundial.',
    shirt: require('../../assets/camisetas/a06.webp') as ImageSourcePropType,
    hanger: '#E5B23C',
    collar: '#E5B23C',
    ribbon: {
      height: 18,
      bands: [
        ['#E5B23C', 0, 58],
        ['#FFFFFF', 58, 74],
        ['#8CC8F6', 74, 100],
      ],
    },
    colors: {
      bg: '#1A1408',
      card: '#2B2210',
      cardLine: '#7A5E1F',
      field: '#0E1249',
      fieldLine: '#E5B23C',
      nav: '#231B0C',
      ink: '#FFF4D8',
      soft: '#D6C49A',
      line: '#4A3B1A',
      brand: '#1A217A',
      brand2: '#28309A',
      logo1: '#F2C75C',
      door: '#1A217A',
      onDoor: '#FFFFFF',
      doorBar: '#F2C75C',
    },
  }),
  dark('a22', {
    name: 'Qatar 2022',
    kind: 'Suplente',
    about: 'La violeta, por la igualdad de género.',
    shirt: require('../../assets/camisetas/a22.webp') as ImageSourcePropType,
    hanger: '#CDB2FF',
    collar: '#C6A4FF',
    ribbon: {
      height: 14,
      bands: [
        ['#8F63EC', 0, 50],
        ['#C6A4FF', 50, 100],
      ],
    },
    colors: {
      bg: '#1E0F4D',
      card: '#371F7E',
      field: '#1E0F4D',
      nav: '#2A1766',
      ink: '#FAF5FF',
      soft: '#D3BFFB',
      line: '#4F33A0',
      brand: '#35249C',
      brand2: '#5C3DC9',
      logo1: '#D6BEFF',
      door: '#C6A4FF',
      onDoor: '#24105E',
      doorBar: '#4A2BB0',
    },
  }),
  dark('a26', {
    name: 'Mundial 2026',
    kind: 'Suplente',
    about: 'La negra con fileteado porteño.',
    shirt: require('../../assets/camisetas/a26.webp') as ImageSourcePropType,
    hanger: '#5B63F5',
    collar: '#FFFFFF',
    ribbon: {
      height: 15,
      bands: [
        ['#FFFFFF', 0, 40],
        ['#000000', 40, 60],
        ['#46A0F6', 60, 100],
      ],
    },
    colors: {
      bg: '#000000',
      card: '#101014',
      cardLine: '#4A4B58',
      field: '#000000',
      fieldLine: '#FFFFFF',
      nav: '#000000',
      ink: '#FFFFFF',
      soft: '#BDBFCB',
      line: '#2B2B33',
      brand: '#000000',
      brand2: '#1B2470',
      logo1: '#7DBBFF',
      door: '#000000',
      onDoor: '#FFFFFF',
      doorBar: '#FFB91F',
      doorLine: '#FFFFFF',
    },
  }),
];

export const THEMES = Object.fromEntries(
  [...LIGHT_THEMES, ...DARK_THEMES].map((theme) => [theme.key, theme]),
) as Record<ThemeKey, Theme>;
