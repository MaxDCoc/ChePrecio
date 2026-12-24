import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import { space, useTheme } from '@/theme';
import { Backdrop } from './Backdrop';
import { Sun, Wordmark } from './Logo';
import { Text } from './Text';

const DURATION = 1500;

// La entrada: el sol sale, abre los rayos y deja ver el inicio. Mientras, la
// app ya está pidiendo las ofertas.
export function Splash({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const [isOpen, setIsOpen] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsOpen(false);
      onDone();
    }, DURATION);
    return () => clearTimeout(timer);
    // Solo al abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!isOpen) return null;
  return (
    <Animated.View
      exiting={FadeOut.duration(260).reduceMotion(ReduceMotion.Never)}
      style={[styles.splash, { backgroundColor: colors.brand }]}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <Backdrop />
      <Animated.View style={[styles.sun, RISE_SUN]}>
        <Animated.View style={[StyleSheet.absoluteFill, OPEN_RAYS]}>
          <Sun size={148} part="rays" />
        </Animated.View>
        <View style={StyleSheet.absoluteFill}>
          <Sun size={148} part="face" />
        </View>
      </Animated.View>
      <Animated.View style={rise(420)}>
        <Wordmark size={48} />
      </Animated.View>
      <Animated.View style={rise(560)}>
        <Text color="onHead" variant="heading" style={styles.slogan}>
          Barato y para rato
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const RISE_SUN = {
  animationName: {
    from: { transform: [{ translateY: 360 }] },
    to: { transform: [{ translateY: 0 }] },
  },
  animationDuration: 700,
  animationFillMode: 'both',
  animationTimingFunction: cubicBezier(0.2, 1.15, 0.4, 1),
} as const;
const OPEN_RAYS = {
  animationName: {
    from: { transform: [{ rotate: '-34deg' }, { scale: 0.62 }] },
    to: { transform: [{ rotate: '0deg' }, { scale: 1 }] },
  },
  animationDuration: 620,
  animationDelay: 380,
  animationFillMode: 'both',
  animationTimingFunction: cubicBezier(0.2, 1.4, 0.4, 1),
} as const;
const rise = (delay: number) =>
  ({
    animationName: {
      from: { opacity: 0, transform: [{ translateY: 24 }] },
      to: { opacity: 1, transform: [{ translateY: 0 }] },
    },
    animationDuration: 420,
    animationDelay: delay,
    animationFillMode: 'both',
    animationTimingFunction: cubicBezier(0.2, 0.9, 0.3, 1),
  }) as const;

const styles = StyleSheet.create({
  splash: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.m,
    overflow: 'hidden',
  },
  sun: { width: 148, height: 148, marginBottom: space.s },
  slogan: { fontSize: 19 },
});
