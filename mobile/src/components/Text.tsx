import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';
import { type Colors, fonts, useColors } from '@/theme';

type Variant = keyof typeof styles;

interface Props extends TextProps {
  variant?: Variant;
  color?: keyof Colors;
}

export function Text({ variant = 'body', color, style, ...props }: Props) {
  const colors = useColors();
  return (
    <NativeText
      // Respeta la letra grande del teléfono, sin romper los precios
      maxFontSizeMultiplier={variant === 'display' ? 1.1 : 1.4}
      style={[
        styles[variant],
        { color: colors[color ?? (variant === 'small' ? 'soft' : 'ink')] },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  // Los números que se ven de lejos
  display: {
    fontFamily: fonts.title,
    fontSize: 46,
    lineHeight: 50,
    fontVariant: ['tabular-nums'],
  },
  title: { fontFamily: fonts.title, fontSize: 29, lineHeight: 33 },
  heading: { fontFamily: fonts.title, fontSize: 23, lineHeight: 27 },
  price: {
    fontFamily: fonts.title,
    fontSize: 21,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  strong: { fontFamily: fonts.textSemi, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: fonts.textMedium, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.textMedium, fontSize: 14, lineHeight: 19 },
});
