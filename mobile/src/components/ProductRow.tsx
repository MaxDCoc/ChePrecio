import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  offersQuery,
  productQuery,
  queryClient,
  rememberPreview,
} from '@/api/queries';
import type { ProductResult } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, plural, tidy } from '@/lib/format';
import { colors, space } from '@/theme';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

export const ProductRow = memo(function ProductRow({
  product,
}: {
  product: ProductResult;
}) {
  const place = usePlace();
  const name = tidy(product.name);

  // Empieza a pedirlo al apoyar el dedo: cuando la pantalla abre, ya casi está
  const prefetch = () => {
    void queryClient.prefetchQuery(productQuery(product.id));
    void queryClient.prefetchQuery(offersQuery(product.id, place));
  };

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${name}, desde ${formatMoney(product.cents)}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPressIn={prefetch}
      onPress={() => {
        rememberPreview(product);
        router.push({
          pathname: '/producto/[id]',
          params: { id: product.id },
        });
      }}
    >
      <ProductImage url={product.imageUrl} />
      <View style={styles.text}>
        <Text variant="strong" numberOfLines={2}>
          {name}
        </Text>
        <Text variant="small">
          En {plural(product.places, 'lugar', 'lugares')} del país
        </Text>
      </View>
      <View style={styles.price}>
        <Text variant="small">desde</Text>
        <Text variant="price">{formatMoney(product.cents)}</Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { backgroundColor: colors.shelf },
  text: { flex: 1, gap: 2 },
  price: { alignItems: 'flex-end' },
});
