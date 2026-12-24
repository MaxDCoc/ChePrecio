import { createContext, type ReactNode, useContext } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { type Colors, type Theme, THEMES } from './themes';
import { WIDE } from './tokens';

export * from './tokens';
export type { Colors, Theme, ThemeKey } from './themes';

const ThemeContext = createContext<Theme>(THEMES.claro);

// Se puede anidar: la vista previa de una camiseta usa su tema sin cambiar el
// de la app
export function ThemeProvider({
  theme,
  children,
}: {
  theme: Theme;
  children: ReactNode;
}) {
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export const useColors = (): Colors => useTheme().colors;

// Estilos que dependen de los colores. Se arman una sola vez por tema.
export function themed<T extends StyleSheet.NamedStyles<T>>(
  create: (colors: Colors, theme: Theme) => T & StyleSheet.NamedStyles<T>,
): () => T {
  const cache = new Map<string, T>();
  return function useThemedStyles() {
    const theme = useTheme();
    let styles = cache.get(theme.key);
    if (!styles) {
      styles = StyleSheet.create(create(theme.colors, theme));
      cache.set(theme.key, styles);
    }
    return styles;
  };
}

export const useIsWide = () => useWindowDimensions().width >= WIDE;
