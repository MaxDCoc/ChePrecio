import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { colors, space } from '@/theme';

// Mientras carga, la forma de lo que viene: la pantalla no salta al llegar
export function SkeletonRows({ count = 6 }: { count?: number }) {
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(0.45, { duration: 700 }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
    return () => {
      pulse.value = 1;
    };
  }, [pulse]);
  const animated = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <Animated.View
      style={animated}
      accessibilityLabel="Cargando"
      accessibilityRole="progressbar"
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.image} />
          <View style={styles.lines}>
            <View style={[styles.line, { width: i % 2 ? '85%' : '70%' }]} />
            <View style={[styles.line, { width: '40%' }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
  },
  image: {
    width: 56,
    height: 56,
    borderRadius: 6,
    backgroundColor: colors.line,
  },
  lines: { flex: 1, gap: space.s },
  line: { height: 14, borderRadius: 4, backgroundColor: colors.line },
});
