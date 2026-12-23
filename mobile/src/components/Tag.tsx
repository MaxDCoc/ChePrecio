import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { stamp } from '@/lib/haptics';
import { colors } from '@/theme';

const WAVE = 4;

// El contorno de una etiqueta de etiquetadora: recta arriba y abajo, y con
// ondas a los costados, por donde se corta el rollo
function outline(width: number, height: number): string {
  const waves = Math.max(2, Math.round(height / 13));
  const step = height / waves;
  const right = Array.from(
    { length: waves },
    () => `q ${WAVE} ${step / 2} 0 ${step}`,
  );
  const left = right.map(() => `q ${-WAVE} ${-step / 2} 0 ${-step}`);
  return `M ${WAVE} 0 H ${width - WAVE} ${right.join(' ')} H ${WAVE} ${left.join(' ')} Z`;
}

interface Props {
  children: ReactNode;
  // Cuando cambia, la etiqueta se vuelve a pegar
  stampKey?: string;
  style?: ViewStyle;
}

export function Tag({ children, stampKey, style }: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const progress = useSharedValue(stampKey ? 0 : 1);

  useEffect(() => {
    if (!stampKey) return;
    progress.value = 0;
    progress.value = withSpring(1, {
      // Un rebote corto, de un tercio de segundo
      mass: 1,
      damping: 18,
      stiffness: 260,
      // Con "reducir movimiento", aparece directamente
      reduceMotion: ReduceMotion.System,
    });
    stamp();
  }, [stampKey, progress]);

  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.value * 2),
    transform: [
      { rotate: `${-2 - (1 - progress.value) * 6}deg` },
      { scale: 1.25 - progress.value * 0.25 },
    ],
  }));

  return (
    <Animated.View
      style={[styles.tag, style, animated]}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      <View style={StyleSheet.absoluteFill}>
        {size.width > 0 && (
          <Svg width={size.width} height={size.height}>
            <Path d={outline(size.width, size.height)} fill={colors.tag} />
          </Svg>
        )}
      </View>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start' },
});
