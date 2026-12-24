import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { offerAlerts } from '@/alerts/phone';
import type { ProductResult } from '@/api/types';
import { addToBasket, useQuantity } from '@/hooks/useBasket';
import { toggleFavorite, useIsFavorite } from '@/hooks/useFavorites';
import { stamp, success } from '@/lib/haptics';
import { radius, space, themed, TOUCH } from '@/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Press } from './Press';
import { Stepper } from './Stepper';
import { Text } from './Text';

// Guardarlo y sumarlo a la lista
export function ProductActions({ product }: { product: ProductResult }) {
  const styles = useStyles();
  const isFavorite = useIsFavorite(product.id);
  const quantity = useQuantity(product.id);
  return (
    <View style={base.actions}>
      <Press
        accessibilityLabel={
          isFavorite ? 'Sacar de favoritos' : 'Guardar y avisarme si baja'
        }
        aria-pressed={isFavorite}
        depth={0.88}
        style={styles.heart}
        onPress={() => {
          if (toggleFavorite(product)) {
            success();
            void offerAlerts().catch(() => {});
          } else {
            stamp();
          }
        }}
      >
        <Icon
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={26}
          color={isFavorite ? 'bad' : 'ink'}
        />
      </Press>
      {quantity === 0 ? (
        <View style={base.main}>
          <Button
            icon="cart-plus"
            label="Sumar a mi lista"
            onPress={() => {
              stamp();
              addToBasket(product);
            }}
          />
        </View>
      ) : (
        <View style={[base.main, base.inList]}>
          <Text variant="strong">En tu lista</Text>
          <Stepper
            name={product.name}
            quantity={quantity}
            onChange={(change) => addToBasket(product, change)}
          />
        </View>
      )}
    </View>
  );
}

// En el celular quedan siempre a mano, abajo
export function ActionBar({ product }: { product: ProductResult }) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottom, space.m) }]}>
      <ProductActions product={product} />
    </View>
  );
}

const base = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  main: { flex: 1 },
  inList: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});

const useStyles = themed((colors) => ({
  heart: {
    width: TOUCH + 4,
    height: TOUCH + 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  bar: {
    paddingHorizontal: space.l,
    paddingTop: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
}));
