import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { listQuery } from '@/api/queries';
import { Icon } from '@/components/Icon';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { ProductRow } from '@/components/ProductRow';
import { Grid } from '@/components/Shelf';
import { Text } from '@/components/Text';
import {
  type Favorite,
  toggleFavorite,
  useFavorites,
} from '@/hooks/useFavorites';
import { formatMoney } from '@/lib/format';
import { fonts, space, TOUCH } from '@/theme';

const keyOf = (favorite: Favorite) => favorite.id;

export default function FavoritesScreen() {
  const favorites = useFavorites();
  const ids = useMemo(() => favorites.map(({ id }) => id), [favorites]);
  const { data, refetch } = useQuery(listQuery(ids));
  const today = useMemo(
    () => new Map(data?.map((product) => [product.id, product])),
    [data],
  );

  return (
    <Page isTab title="Favoritos" onRefresh={refetch}>
      {favorites.length === 0 ? (
        <Message
          icon="heart-outline"
          title="Todavía no guardaste nada"
          detail="Tocá el corazón de un producto y te avisamos acá cuando baje de precio."
          action={{
            label: 'Buscar un producto',
            onPress: () => router.navigate('/buscar'),
          }}
        />
      ) : (
        <View style={styles.list}>
          <Grid
            items={favorites}
            keyOf={keyOf}
            min={330}
            render={(favorite) => {
              const product = today.get(favorite.id) ?? favorite;
              return (
                <View style={styles.row}>
                  <View style={styles.product}>
                    <ProductRow
                      product={product}
                      detail={
                        <Change now={product.cents} before={favorite.cents} />
                      }
                    />
                  </View>
                  <Press
                    accessibilityLabel={`Sacar ${favorite.name} de favoritos`}
                    depth={0.88}
                    style={styles.heart}
                    onPress={() => toggleFavorite(favorite)}
                  >
                    <Icon name="heart" color="bad" />
                  </Press>
                </View>
              );
            }}
          />
        </View>
      )}
    </Page>
  );
}

// Si subió o bajó desde que lo guardó
function Change({ now, before }: { now: number; before: number }) {
  const change = now - before;
  if (Math.abs(change) * 100 < before) {
    return <Text variant="small">Sigue al mismo precio</Text>;
  }
  return (
    <Text
      variant="small"
      color={change < 0 ? 'good' : 'bad'}
      style={styles.change}
    >
      {change < 0 ? 'Bajó' : 'Subió'} {formatMoney(Math.abs(change))}
    </Text>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.l, paddingTop: space.s },
  row: { flexDirection: 'row', alignItems: 'center' },
  product: { flex: 1 },
  heart: {
    width: TOUCH,
    height: TOUCH,
    marginRight: -space.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  change: { fontFamily: fonts.textBold },
});
