import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';
import { sunBeams } from '@/theme/drawings';
import { Fabric, hasFabric, Ribbon } from '@/theme/Fabric';

const BEAMS_SIZE = 1500;
const BEAMS = sunBeams(BEAMS_SIZE / 2);

// El sol de la bandera, enorme y tono sobre tono, que gira muy despacio
export function Beams({ top = '60%' }: { top?: ViewStyle['top'] }) {
  const { colors } = useTheme();
  const isCalm = useReducedMotion();
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.beams,
        { top },
        !isCalm && {
          animationName: { to: { transform: [{ rotate: '360deg' }] } },
          animationDuration: '90s',
          animationIterationCount: 'infinite',
          animationTimingFunction: 'linear',
        },
      ]}
    >
      <Svg width={BEAMS_SIZE} height={BEAMS_SIZE} aria-hidden>
        <Path d={BEAMS} fill={colors.brand2} />
      </Svg>
    </Animated.View>
  );
}

// El pecho de la camiseta: la tela del tema, el cuello arriba y el puño abajo.
// Los temas estándar llevan el sol y las tres franjas.
export function Backdrop({
  head = 0,
  hasRibbon = true,
}: {
  // Hasta dónde llega el encabezado, que puede ser de otro color
  head?: number;
  hasRibbon?: boolean;
}) {
  const { key, colors, ribbon, collar } = useTheme();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  return (
    <View
      style={[styles.fill, { backgroundColor: colors.brand }]}
      pointerEvents="none"
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      {hasFabric(key) ? (
        <Fabric
          theme={key}
          part="chest"
          width={width}
          height={height}
          head={head}
        />
      ) : (
        <>
          <Beams />
          {/* Se apaga hacia el encabezado, para que el texto se lea limpio */}
          {width > 0 && (
            <Svg width={width} height={260} style={styles.fade} aria-hidden>
              <Defs>
                <LinearGradient id="head" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset={0.46} stopColor={colors.brand} />
                  <Stop offset={1} stopColor={colors.brand} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect width={width} height={260} fill="url(#head)" />
            </Svg>
          )}
        </>
      )}
      {collar && <View style={[styles.collar, { backgroundColor: collar }]} />}
      {hasRibbon && (
        <View style={styles.ribbon}>
          <Ribbon
            theme={key}
            width={width}
            height={ribbon.height}
            bands={ribbon.bands}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  beams: {
    position: 'absolute',
    left: '50%',
    width: BEAMS_SIZE,
    height: BEAMS_SIZE,
    marginLeft: -BEAMS_SIZE / 2,
    marginTop: -BEAMS_SIZE / 2,
  },
  fade: { position: 'absolute', top: 0, left: 0 },
  collar: { position: 'absolute', top: 0, left: 0, right: 0, height: 7 },
  ribbon: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
