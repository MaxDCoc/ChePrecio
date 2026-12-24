import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { usePlace } from '@/hooks/usePlace';
import { fonts, space, TOUCH, useIsWide } from '@/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

// Desde dónde se están mirando los precios. Tocarlo abre la pantalla para
// cambiarlo. En la compu ya está arriba, en todas las pantallas.
export function PlaceLine() {
  const { point, km } = usePlace();
  if (useIsWide()) return null;
  return (
    <Press
      accessibilityHint="Cambia dónde se buscan sucursales"
      style={styles.line}
      onPress={() => router.navigate('/ubicacion')}
    >
      <Icon name="map-marker-outline" size={20} />
      <Text variant="small" color="ink" style={styles.text}>
        {point ? (
          <>
            Hasta {km} km de <Text style={styles.name}>{point.label}</Text>, y
            online
          </>
        ) : (
          <Text style={styles.name}>
            Solo tiendas online. Elegí dónde comprás para ver las de cerca
          </Text>
        )}
      </Text>
      <Icon name="chevron-down" size={20} />
    </Press>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs + 2,
    maxWidth: '100%',
  },
  text: { flexShrink: 1, fontSize: 15 },
  name: { fontFamily: fonts.textBold, fontSize: 15, lineHeight: 19 },
});
