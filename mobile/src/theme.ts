// La app se parece a una góndola: abajo, un riel violeta tinta con los
// botones; el mejor precio, en una etiqueta flúo de etiquetadora. Lo demás
// queda callado para que se lea el precio.
export const colors = {
  ink: '#231B52',
  inkSoft: '#625B88',
  shelf: '#EFEEF6',
  paper: '#FFFFFF',
  line: '#DCD9EA',
  tag: '#3DF08B',
  tagSoft: '#DDFBE8',
  good: '#0B6B3A',
  onRail: '#C9C4E6',
  error: '#B3261E',
  notice: '#FFF1C2',
  onNotice: '#5C4300',
} as const;

// Asap y Saira son de Omnibus-Type, una fundición de Buenos Aires
export const fonts = {
  text: 'Asap_400Regular',
  textMedium: 'Asap_500Medium',
  textBold: 'Asap_700Bold',
  price: 'SairaCondensed_600SemiBold',
  priceBold: 'SairaCondensed_800ExtraBold',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;

// Lo mínimo para acertarle con el pulgar
export const TOUCH = 48;

// En una tablet o en la web, la app no se estira más que esto
export const MAX_WIDTH = 640;
