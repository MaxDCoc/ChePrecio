import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { MAX_WIDTH } from '@/theme';

// El ancho de un teléfono, centrado si la pantalla es más grande
export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
});
