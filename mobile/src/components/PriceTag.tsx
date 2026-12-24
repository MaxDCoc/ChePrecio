import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { formatMoney } from '@/lib/format';
import { fonts, useColors } from '@/theme';
import { Text } from './Text';

const CUT = 13;

// El precio ganador, en la etiqueta amarilla con la punta cortada
export function PriceTag({
  cents,
  size = 34,
  animated = false,
  delay = 0,
}: {
  cents: number;
  size?: number;
  animated?: boolean;
  delay?: number;
}) {
  const colors = useColors();
  const isCalm = useReducedMotion() || !animated;
  const [box, setBox] = useState({ width: 0, height: 0 });
  const { width: w, height: h } = box;
  return (
    <Animated.View
      onLayout={({ nativeEvent: { layout } }) =>
        setBox({ width: layout.width, height: layout.height })
      }
      style={[
        styles.tag,
        !isCalm && {
          animationName: STAMP,
          animationDuration: 460,
          animationDelay: delay,
          animationFillMode: 'both',
          animationTimingFunction: cubicBezier(0.2, 1.45, 0.4, 1),
        },
      ]}
    >
      <View style={StyleSheet.absoluteFill}>
        {w > 0 && (
          <Svg width={w} height={h}>
            <Path
              d={`M7 0H${w - CUT}L${w} ${CUT}V${h - 7}Q${w} ${h} ${w - 7} ${h}H7Q0 ${h} 0 ${h - 7}V7Q0 0 7 0Z`}
              fill={colors.sun}
            />
          </Svg>
        )}
      </View>
      <Text
        maxFontSizeMultiplier={1.15}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          fontFamily: fonts.title,
          fontSize: size,
          lineHeight: size * 1.16,
          fontVariant: ['tabular-nums'],
          color: colors.onSun,
        }}
      >
        {formatMoney(cents)}
      </Text>
    </Animated.View>
  );
}

const STAMP = {
  '0%': { opacity: 0, transform: [{ rotate: '-9deg' }, { scale: 1.3 }] },
  '100%': { opacity: 1, transform: [{ rotate: '-2.5deg' }, { scale: 1 }] },
} as const;

const styles = StyleSheet.create({
  tag: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingLeft: 12,
    paddingRight: 18,
    paddingVertical: 4,
    transform: [{ rotate: '-2.5deg' }],
  },
});
