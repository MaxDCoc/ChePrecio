import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertsSwitch } from '@/components/AlertsSwitch';
import { FavoriteRow } from '@/components/FavoriteRow';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { markAlertsSeen, useAlerts } from '@/hooks/useAlerts';
import { space } from '@/theme';

export default function AlertsScreen() {
  const { rows, drops, unseen, isLoading } = useAlerts();
  const alerts = rows
    .filter(({ change }) => change?.isAlert)
    .sort((a, b) => (b.change?.percent ?? 0) - (a.change?.percent ?? 0));

  // Al verlos, se apaga el globito de la campana
  useEffect(() => {
    if (unseen > 0) markAlertsSeen(drops);
  }, [drops, unseen]);

  return (
    <Page isNarrow title="Avisos de precio">
      <View style={styles.top}>
        <PlaceLine />
        <AlertsSwitch />
      </View>
      {isLoading ? (
        <SkeletonRows />
      ) : drops.length > 0 ? (
        <View style={styles.list}>
          <Text color="soft">
            De los que guardaste, estos salen menos que antes:
          </Text>
          {alerts.map((row) => (
            <FavoriteRow key={row.favorite.id} {...row} />
          ))}
        </View>
      ) : rows.length > 0 ? (
        <Message
          icon="bell-check-outline"
          title="Ninguno bajó todavía"
          detail={
            rows.length === 1
              ? 'Seguimos el precio del producto que guardaste. Cuando baje, aparece acá.'
              : `Seguimos el precio de los ${rows.length} que guardaste. Cuando baje alguno, aparece acá.`
          }
          action={{
            label: 'Ver mis favoritos',
            onPress: () => router.navigate('/favoritos'),
          }}
        />
      ) : (
        <Message
          icon="bell-outline"
          title="Te avisamos cuando baje"
          detail="Tocá el corazón en los productos que te interesan. Si alguno baja de precio, aparece acá."
          action={{
            label: 'Buscar un producto',
            onPress: () => router.navigate('/buscar'),
          }}
        />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.l, paddingTop: space.s, gap: space.s + 2 },
  top: { paddingHorizontal: space.l, gap: space.s },
});
