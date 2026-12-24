import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/Logo';
import { MenuRow } from '@/components/MenuRow';
import { Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { useAlerts } from '@/hooks/useAlerts';
import { useBasketCount } from '@/hooks/useBasket';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { plural } from '@/lib/format';
import { space, useTheme } from '@/theme';
import { useAppearance } from '@/theme/appearance';

export default function ProfileScreen() {
  const theme = useTheme();
  const { mode } = useAppearance();
  const mine = useMyPayments();
  const place = usePlace();
  const count = useBasketCount();
  const { drops } = useAlerts();
  const names = [...mine];
  return (
    <Page isTab isNarrow title="Mi perfil">
      <View style={styles.content}>
        <Card style={styles.card}>
          <MenuRow
            isFirst
            title="Apariencia"
            detail={`${theme.shirt ? `Camiseta de ${theme.name}, ${theme.kind.toLowerCase()}` : theme.isDark ? 'Oscura' : 'Clara'}${mode === 'auto' ? ', cambia sola con el teléfono' : ''}`}
            picture={
              theme.shirt ? (
                <Image source={theme.shirt} style={styles.shirt} alt="" />
              ) : (
                <AppIcon size={40} />
              )
            }
            onPress={() => router.navigate('/apariencia')}
          />
          <MenuRow
            icon="credit-card-multiple-outline"
            title="Mis tarjetas y clubes"
            detail={
              names.length > 0
                ? `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` y ${names.length - 3} más` : ''}`
                : 'Marcá las que tenés y te decimos cuánto pagás vos'
            }
            onPress={() => router.navigate('/tarjetas')}
          />
          <MenuRow
            icon="map-marker-outline"
            title="Dónde comprás"
            detail={
              place.point
                ? `Hasta ${place.km} km de ${place.point.label}`
                : 'Solo tiendas online'
            }
            onPress={() => router.navigate('/ubicacion')}
          />
        </Card>
        <Card style={styles.card}>
          <MenuRow
            isFirst
            icon="cart-outline"
            title="Mi lista"
            detail={
              count > 0
                ? plural(count, 'producto', 'productos')
                : 'Vacía. Sumá productos y te decimos dónde sale menos'
            }
            onPress={() => router.navigate('/lista')}
          />
          <MenuRow
            icon="bell-outline"
            title="Avisos de precio"
            detail={
              drops.length > 0
                ? `${plural(drops.length, 'favorito bajó', 'favoritos bajaron')} de precio`
                : 'Te avisamos cuando baje un favorito'
            }
            onPress={() => router.navigate('/avisos')}
          />
          <MenuRow
            icon="sale-outline"
            title="Promos de hoy"
            detail="Bancos, billeteras y clubes"
            onPress={() => router.navigate('/promos')}
          />
        </Card>
        <Text variant="small" style={styles.note}>
          No hace falta crear una cuenta. Tu lista, tus favoritos y tus tarjetas
          quedan guardados solo en este dispositivo.
        </Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
  card: { paddingVertical: space.xs },
  shirt: { width: 40, height: 44 },
  note: { textAlign: 'center', paddingHorizontal: space.l },
});
