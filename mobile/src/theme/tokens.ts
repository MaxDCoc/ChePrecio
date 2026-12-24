// Lo que no cambia con el tema
export const fonts = {
  title: 'ChangaOne_400Regular',
  text: 'EncodeSansSemiCondensed_400Regular',
  textMedium: 'EncodeSansSemiCondensed_500Medium',
  textSemi: 'EncodeSansSemiCondensed_600SemiBold',
  textBold: 'EncodeSansSemiCondensed_700Bold',
} as const;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const;
export const radius = { s: 10, m: 14, l: 20, xl: 26, full: 99 } as const;

// Lo mínimo para acertarle con el pulgar
export const TOUCH = 48;

// Desde este ancho, la app se ordena como una página de computadora
export const WIDE = 900;
// Una columna de lectura, y el ancho máximo de las grillas en la computadora
export const MAX_WIDTH = 640;
export const MAX_WIDE = 1120;
