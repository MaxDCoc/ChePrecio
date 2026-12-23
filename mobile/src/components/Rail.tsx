import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, MAX_WIDTH, space } from '@/theme';

// El riel de la góndola: los controles, abajo, donde llega el pulgar
export function Rail({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.rail, { paddingBottom: Math.max(bottom, space.m) }]}>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    backgroundColor: colors.ink,
    borderTopWidth: 4,
    borderTopColor: '#4B4189',
    paddingTop: space.m,
    paddingHorizontal: space.l,
  },
  content: {
    flexDirection: 'row',
    gap: space.s,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
});
