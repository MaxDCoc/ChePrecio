import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ListedProduct } from '@/api/types';
import { type Favorite, toggleFavorite } from '@/hooks/useFavorites';
import type { Change } from '@/lib/alerts';
import { formatDistance, formatMoney } from '@/lib/format';
import { stamp } from '@/lib/haptics';
import { fonts, space, TOUCH } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Icon } from './Icon';
import { Press } from './Press';
import { ProductRow } from './ProductRow';
import { TargetSheet } from './TargetSheet';
import { Text } from './Text';

interface Props {
  favorite: Favorite;
  // Vacíos mientras cargan
  product?: ListedProduct;
  change: Change | null;
}

// Un favorito: dónde sale menos hoy, si bajó, y a qué precio avisar
export const FavoriteRow = memo(function FavoriteRow({
  favorite,
  product,
  change,
}: Props) {
  const [isChoosing, setIsChoosing] = useState(false);
  const { targetCents } = favorite;
  const here = product?.here;
  return (
    <View style={styles.row}>
      <View style={styles.product}>
        <ProductRow
          product={{
            ...(product ?? favorite),
            cents: change?.cents ?? product?.cents ?? favorite.cents,
          }}
          sale={
            change
              ? {
                  wasCents: change.percent > 0 ? change.wasCents : null,
                  percent: change.percent,
                }
              : undefined
          }
          detail={
            <View style={styles.detail}>
              {here ? (
                <View style={styles.shop}>
                  <BrandLogo name={here.chain} size={20} />
                  <Text variant="small" style={styles.product}>
                    {here.chain}
                    {here.isOnline || here.km === null
                      ? ', online'
                      : `, ${formatDistance(here.km)}`}
                  </Text>
                </View>
              ) : (
                product && (
                  <Text variant="small">Hoy no se vende cerca tuyo</Text>
                )
              )}
              {targetCents ? (
                <Text
                  variant="small"
                  color={change?.isAlert ? 'good' : 'soft'}
                  style={change?.isAlert && styles.strong}
                >
                  {change?.isAlert ? 'Llegó a' : 'Te avisamos a'}{' '}
                  {formatMoney(targetCents)}
                </Text>
              ) : (
                change?.isAlert && (
                  <Text variant="small" color="good" style={styles.strong}>
                    Bajó {formatMoney(change.wasCents - change.cents)}
                  </Text>
                )
              )}
            </View>
          }
        />
      </View>
      <View style={styles.actions}>
        <Press
          accessibilityLabel={`Sacar ${favorite.name} de favoritos`}
          depth={0.88}
          style={styles.action}
          onPress={() => {
            stamp();
            toggleFavorite(favorite);
          }}
        >
          <Icon name="heart" color="bad" />
        </Press>
        <Press
          accessibilityLabel={`Elegir a qué precio avisarte de ${favorite.name}`}
          depth={0.88}
          style={styles.action}
          onPress={() => setIsChoosing(true)}
        >
          <Icon
            name={targetCents ? 'bell-ring' : 'bell-outline'}
            color={targetCents ? 'ink' : 'soft'}
          />
        </Press>
      </View>
      {isChoosing && (
        <TargetSheet
          favorite={favorite}
          cents={change?.cents ?? product?.cents ?? favorite.cents}
          onClose={() => setIsChoosing(false)}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  product: { flex: 1 },
  detail: { gap: 3, marginTop: 2 },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  strong: { fontFamily: fonts.textBold },
  actions: { marginRight: -space.s },
  action: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
