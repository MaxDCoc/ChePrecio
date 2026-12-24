import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ProductResult } from '@/api/types';
import { formatMoney, plural, tidy } from '@/lib/format';
import { radius, space, themed } from '@/theme';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { Text } from './Text';
import { useOpenProduct } from './Tiles';

interface Props {
  product: ProductResult;
  // Lo que va debajo del nombre, en vez de en cuántos lugares está
  detail?: ReactNode;
}

export const ProductRow = memo(function ProductRow({ product, detail }: Props) {
  const styles = useStyles();
  const open = useOpenProduct(product);
  const name = tidy(product.name);
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${name}, desde ${formatMoney(product.cents)}`}
      depth={0.985}
      style={styles.row}
      {...open}
    >
      <ProductImage url={product.imageUrl} size={64} />
      <View style={base.text}>
        <Text variant="body" numberOfLines={3} style={base.name}>
          {name}
        </Text>
        {detail ?? (
          <Text variant="small">
            En {plural(product.places, 'lugar', 'lugares')}
          </Text>
        )}
      </View>
      <View style={base.price}>
        <Text variant="small">desde</Text>
        <Text variant="price">{formatMoney(product.cents)}</Text>
      </View>
    </Press>
  );
});

const base = StyleSheet.create({
  text: { flex: 1, gap: 2 },
  name: { fontSize: 15.5, lineHeight: 20 },
  price: { alignItems: 'flex-end' },
});

const useStyles = themed((colors, { isDark }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: 10,
    paddingRight: 14,
    borderRadius: radius.l,
    borderWidth: isDark ? 1.5 : 0,
    borderColor: colors.cardLine,
    backgroundColor: colors.card,
  },
}));
