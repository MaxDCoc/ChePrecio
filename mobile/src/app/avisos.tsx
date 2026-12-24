import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { ProductRow } from '@/components/ProductRow';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { markAlertsSeen, useAlerts } from '@/hooks/useAlerts';
import { useFavorites } from '@/hooks/useFavorites';
import { formatMoney } from '@/lib/format';
import { fonts, space } from '@/theme';

export default function AlertsScreen() {
  const favorites = useFavorites();
  const { drops, unseen, isLoading } = useAlerts();

  // Al verlos, se apaga el globito de la campana
  useEffect(() => {
    if (unseen > 0) markAlertsSeen(drops);
  }, [drops, unseen]);

  return (
    <Page isNarrow title="Avisos de precio">
      {isLoading ? (
        <SkeletonRows />
      ) : drops.length > 0 ? (
        <View style={styles.list}>
          <Text color="soft">Bajaron desde que los guardaste:</Text>
          {drops.map((drop) => (
            <ProductRow
              key={drop.id}
              product={drop}
              detail={
                <Text variant="small" color="good" style={styles.drop}>
                  Bajó {drop.percent}%: salía {formatMoney(drop.wasCents)}
                </Text>
              }
            />
          ))}
        </View>
      ) : favorites.length > 0 ? (
        <Message
          icon="bell-check-outline"
          title="Ninguno bajó todavía"
          detail={
            favorites.length === 1
              ? 'Seguimos el precio del producto que guardaste. Cuando baje, aparece acá.'
              : `Seguimos el precio de los ${favorites.length} que guardaste. Cuando baje alguno, aparece acá.`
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
  drop: { fontFamily: fonts.textBold },
});
