import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { fonts, useColors } from '@/theme';
import { sunRays } from '@/theme/drawings';
import { Text } from './Text';

const RAYS = sunRays(60, 35, 59);

// El sol de 32 rayos: el logo de la app
export const Sun = memo(function Sun({
  size,
  part = 'all',
}: {
  size: number;
  // En la entrada, los rayos se abren aparte
  part?: 'all' | 'rays' | 'face';
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>
      {part !== 'face' && <Path d={RAYS} fill="#FFB91F" />}
      {part !== 'rays' && (
        <>
          <Circle cx={60} cy={60} r={36} fill="#FFB91F" />
          <Circle
            cx={60}
            cy={60}
            r={31}
            fill="none"
            stroke="#13235B"
            strokeWidth={2.5}
            opacity={0.9}
          />
          <SvgText
            x={60}
            y={76}
            fontSize={45}
            fontFamily={fonts.title}
            textAnchor="middle"
            fill="#13235B"
          >
            %
          </SvgText>
        </>
      )}
    </Svg>
  );
});

// El ícono de la app: el sol sobre las tres franjas de la bandera
export function AppIcon({ size }: { size: number }) {
  return (
    <View
      style={[
        styles.icon,
        { width: size, height: size, borderRadius: size * 0.23 },
      ]}
    >
      <View style={StyleSheet.absoluteFill}>
        <View style={[styles.band, { flex: 32 }]} />
        <View style={{ flex: 36, backgroundColor: '#FFFFFF' }} />
        <View style={[styles.band, { flex: 32 }]} />
      </View>
      {/* En la web, un dibujo suelto queda detrás de las franjas */}
      <View>
        <Sun size={size * 0.88} />
      </View>
    </View>
  );
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <View
      style={[styles.logo, { gap: size * 0.2 }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel="ChePrecio"
    >
      <Sun size={size * 1.62} />
      <Wordmark size={size} />
    </View>
  );
}

export function Wordmark({ size }: { size: number }) {
  const colors = useColors();
  const letters = {
    fontFamily: fonts.title,
    fontSize: size,
    lineHeight: size * 1.15,
  };
  return (
    <Text
      style={[letters, { color: colors.logo2 }]}
      maxFontSizeMultiplier={1.1}
      numberOfLines={1}
    >
      <Text style={[letters, { color: colors.logo1 }]}>Che</Text>Precio
    </Text>
  );
}

const styles = StyleSheet.create({
  logo: { flexDirection: 'row', alignItems: 'center' },
  icon: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  band: { backgroundColor: '#74ACDF' },
});
