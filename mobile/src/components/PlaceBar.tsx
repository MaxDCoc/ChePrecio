import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { usePlace } from '@/hooks/usePlace';
import { colors, space, TOUCH } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

// Dónde se está buscando. Tocarla abre la pantalla para cambiarlo.
export function PlaceBar() {
  const { point, km } = usePlace();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Cambia dónde se buscan sucursales"
      style={({ pressed }) => [
        styles.bar,
        !point && styles.empty,
        pressed && styles.pressed,
      ]}
      onPress={() => router.push('/ubicacion')}
    >
      <Icon
        name={point ? 'map-marker' : 'map-marker-plus-outline'}
        size={20}
        color={point ? 'ink' : 'good'}
      />
      <Text
        variant="strong"
        color={point ? 'ink' : 'good'}
        style={styles.text}
        numberOfLines={2}
      >
        {point
          ? `Hasta ${km} km de ${point.label}`
          : 'Elegí dónde estás para ver sucursales cerca'}
      </Text>
      <Icon name="chevron-right" size={20} color={point ? 'inkSoft' : 'good'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  empty: { backgroundColor: colors.tagSoft, borderColor: colors.tagSoft },
  pressed: { opacity: 0.6 },
  text: { flex: 1 },
});
