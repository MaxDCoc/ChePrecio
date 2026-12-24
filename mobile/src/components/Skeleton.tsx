import { type DimensionValue, StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { radius, space, useColors } from '@/theme';

// Mientras carga, la forma de lo que viene: la pantalla no salta al llegar
export function Bone({
  width = '100%',
  height,
  round = radius.s,
}: {
  width?: DimensionValue;
  height: number;
  round?: number;
}) {
  const colors = useColors();
  const isCalm = useReducedMotion();
  return (
    <Animated.View
      aria-hidden
      style={[
        { width, height, borderRadius: round, backgroundColor: colors.line },
        !isCalm && {
          animationName: { from: { opacity: 1 }, to: { opacity: 0.45 } },
          animationDuration: 700,
          animationIterationCount: 'infinite',
          animationDirection: 'alternate',
        },
      ]}
    />
  );
}

export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <View
      style={styles.rows}
      accessibilityLabel="Cargando"
      accessibilityRole="progressbar"
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <Bone width={60} height={60} />
          <View style={styles.lines}>
            <Bone width={i % 2 ? '85%' : '70%'} height={14} />
            <Bone width="40%" height={14} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { padding: space.l, gap: space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  lines: { flex: 1, gap: space.s },
});
