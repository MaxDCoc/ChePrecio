import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAccount } from '@/account';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { AppIcon } from '@/components/Logo';
import { MenuRow } from '@/components/MenuRow';
import { Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { useAlerts } from '@/hooks/useAlerts';
import { useBasketCount } from '@/hooks/useBasket';
import { useInterests } from '@/hooks/useInterests';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { departmentName } from '@/lib/departments';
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
  const account = useAccount();
  const interests = useInterests();
  return (
    <Page isTab isNarrow title="Mi perfil">
      <View style={styles.content}>
        {account ? (
          <Card style={styles.card}>
            <MenuRow
              isFirst
              icon="account-circle-outline"
              title="Tu cuenta"
              detail={account.email}
              onPress={() => router.navigate('/cuenta')}
            />
          </Card>
        ) : (
          <JoinCard />
        )}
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
            icon="star-outline"
            title="Qué querés ver"
            detail={
              interests.length > 0
                ? listNames(interests.map(departmentName))
                : 'Elegí los rubros que te interesan'
            }
            onPress={() => router.navigate('/gustos')}
          />
          <MenuRow
            icon="credit-card-multiple-outline"
            title="Mis tarjetas y clubes"
            detail={
              names.length > 0
                ? listNames(names)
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
            icon="calendar-clock"
            title="Mis cosas"
            detail="Cuánto te duró cada una"
            onPress={() => router.navigate('/cosas')}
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
        <Card style={styles.card}>
          <MenuRow
            isFirst
            icon="gamepad-variant-outline"
            title="Cómo funciona"
            detail="La app en cuatro juegos cortos"
            onPress={() => router.navigate('/como-funciona')}
          />
          <MenuRow
            icon="shield-lock-outline"
            title="Privacidad"
            detail="Qué guardamos y qué no"
            onPress={() => router.navigate('/privacidad')}
          />
        </Card>
      </View>
    </Page>
  );
}

const listNames = (names: string[]) =>
  names.slice(0, 3).join(', ') +
  (names.length > 3 ? ` y ${names.length - 3} más` : '');

// La cuenta es opcional: se ofrece, y se dice qué suma
function JoinCard() {
  return (
    <Card style={styles.join}>
      <Text variant="heading" accessibilityRole="header">
        Llevá lo tuyo a todos lados
      </Text>
      <Text color="soft">
        Con una cuenta, tus favoritos, tu lista y tus tarjetas están en todos
        tus equipos. Sin cuenta, la app funciona igual y todo queda en este.
      </Text>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            label="Crear mi cuenta"
            onPress={() =>
              router.navigate({
                pathname: '/ingresar',
                params: { modo: 'registro' },
              })
            }
          />
        </View>
        <View style={styles.action}>
          <Button
            kind="quiet"
            label="Ya tengo una"
            onPress={() =>
              router.navigate({
                pathname: '/ingresar',
                params: { modo: 'ingreso' },
              })
            }
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
  card: { paddingVertical: space.xs },
  shirt: { width: 40, height: 44 },
  join: { gap: space.m },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  action: { flexGrow: 1 },
});
