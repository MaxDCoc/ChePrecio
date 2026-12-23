import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';
import { colors, fonts } from '@/theme';

type Variant = keyof typeof styles;

interface Props extends TextProps {
  variant?: Variant;
  color?: keyof typeof colors;
}

export function Text({ variant = 'body', color, style, ...props }: Props) {
  return (
    <NativeText
      // Respeta la letra grande del teléfono, sin romper los precios
      maxFontSizeMultiplier={variant === 'tag' ? 1.1 : 1.5}
      style={[styles[variant], color && { color: colors[color] }, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.textBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  heading: {
    fontFamily: fonts.textBold,
    fontSize: 19,
    lineHeight: 25,
    color: colors.ink,
  },
  body: {
    fontFamily: fonts.text,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
  strong: {
    fontFamily: fonts.textMedium,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  small: {
    fontFamily: fonts.text,
    fontSize: 14,
    lineHeight: 20,
    color: colors.inkSoft,
  },
  price: {
    fontFamily: fonts.price,
    fontSize: 24,
    lineHeight: 28,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  tag: {
    fontFamily: fonts.priceBold,
    fontSize: 64,
    lineHeight: 66,
    letterSpacing: -1,
    color: colors.ink,
  },
});
