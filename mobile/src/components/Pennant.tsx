import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { fonts, useColors } from '@/theme';
import { Text } from './Text';

// El descuento: un banderín colgado del borde de la tarjeta. Al aparecer se
// desenrolla y se hamaca un poco.
export function Pennant({
  percent,
  size = 'large',
  delay = 0,
  animated = true,
}: {
  percent: number;
  size?: 'large' | 'small';
  delay?: number;
  animated?: boolean;
}) {
  const colors = useColors();
  const isCalm = useReducedMotion() || !animated;
  const { width, height, number, word } = SIZES[size];
  const cut = width * 0.2;
  return (
    <View
      style={[styles.pennant, { width, height }]}
      accessible
      accessibilityLabel={`${percent}% menos`}
    >
      <Animated.View
        style={[
          styles.cloth,
          !isCalm && {
            animationName: DROP,
            animationDuration: 900,
            animationDelay: delay,
            animationFillMode: 'both',
            animationTimingFunction: cubicBezier(0.2, 0.9, 0.3, 1),
          },
        ]}
      >
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path
            d={`M0 0H${width}V${height}L${width / 2} ${height - cut}L0 ${height}Z`}
            fill={colors.sale}
          />
        </Svg>
        <Text
          maxFontSizeMultiplier={1}
          style={[
            styles.number,
            {
              fontSize: number,
              lineHeight: number * 1.08,
              color: colors.onSale,
            },
          ]}
        >
          {percent}%
        </Text>
        <Text
          maxFontSizeMultiplier={1}
          style={{
            fontFamily: fonts.textBold,
            fontSize: word,
            lineHeight: word * 1.1,
            color: colors.onSale,
          }}
        >
          menos
        </Text>
      </Animated.View>
    </View>
  );
}

const SIZES = {
  large: { width: 74, height: 86, number: 30, word: 14 },
  small: { width: 54, height: 62, number: 21, word: 11 },
} as const;

const at = <Y extends string, D extends string>(y: Y, turn: D) =>
  ({ transform: [{ translateY: y }, { rotate: turn }] }) as const;
const DROP = {
  '0%': at('-105%', '0deg'),
  '45%': at('0%', '5deg'),
  '65%': at('0%', '-3.5deg'),
  '84%': at('0%', '1.5deg'),
  '100%': at('0%', '0deg'),
} as const;

const styles = StyleSheet.create({
  pennant: { position: 'absolute', top: 0, right: 16, zIndex: 2 },
  cloth: {
    flex: 1,
    alignItems: 'center',
    paddingTop: '14%',
    transformOrigin: '50% 0%',
  },
  number: { fontFamily: fonts.title, fontVariant: ['tabular-nums'] },
});
