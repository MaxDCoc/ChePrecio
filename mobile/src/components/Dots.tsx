import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useColors } from '@/theme';

// En qué tarjeta del carrusel se está
export function Dots({ count, current }: { count: number; current: number }) {
  const colors = useColors();
  return (
    <View style={styles.dots} aria-hidden importantForAccessibility="no">
      {Array.from({ length: count }, (_, i) => (
        <Animated.View
          key={i}
          style={[
            styles.dot,
            { backgroundColor: colors.onBrand },
            {
              width: i === current ? 22 : 7,
              opacity: i === current ? 1 : 0.4,
              transitionProperty: ['width', 'opacity'],
              transitionDuration: 250,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
  },
  dot: { height: 7, borderRadius: 4 },
});
