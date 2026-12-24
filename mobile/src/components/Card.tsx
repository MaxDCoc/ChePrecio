import { StyleSheet, View, type ViewProps } from 'react-native';
import { radius, space, useTheme } from '@/theme';

// La superficie sobre la que va la información
export function Card({ style, ...props }: ViewProps) {
  const { colors, isDark } = useTheme();
  return (
    <View
      {...props}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.cardLine,
          borderWidth: isDark ? 1.5 : 0,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.l, padding: space.l, overflow: 'hidden' },
});
