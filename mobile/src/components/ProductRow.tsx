import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PricedProduct } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, plural, tidy } from '@/lib/format';
import { fonts, radius, space, themed } from '@/theme';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { ShopLine } from './ShopLine';
import { Text } from './Text';
import { useOpenProduct } from './Tiles';

interface Props {
  product: PricedProduct;
  // Lo que va debajo del nombre, en vez de dónde sale menos
  detail?: ReactNode;
  // El precio es el de un lugar, no el más bajo de todos: si está rebajado, lo
  // que salía antes y cuánto menos es
  sale?: { wasCents: number | null; percent: number };
}

export const ProductRow = memo(function ProductRow({
  product,
  detail,
  sale,
}: Props) {
  const styles = useStyles();
  const open = useOpenProduct(product);
  const { point } = usePlace();
  const name = tidy(product.name);
  // Dónde sale menos. Con "sale" el precio ya es el de un lugar.
  const here = sale ? null : product.here;
  const cents = here?.cents ?? product.cents;
  const isFrom = !sale && !here;
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${name}, ${isFrom ? 'desde ' : ''}${formatMoney(cents)}`}
      depth={0.985}
      style={styles.row}
      {...open}
    >
      <View>
        <ProductImage url={product.imageUrl} size={64} />
        {sale && sale.percent > 0 && (
          <View style={styles.percent}>
            <Text maxFontSizeMultiplier={1} color="onSale" style={base.percent}>
              {sale.percent}%
            </Text>
          </View>
        )}
      </View>
      <View style={base.text}>
        <Text variant="body" numberOfLines={3} style={base.name}>
          {name}
        </Text>
        {detail ??
          (here ? (
            <ShopLine shop={here} />
          ) : (
            <Text variant="small">
              {here === null
                ? point
                  ? 'No lo venden cerca tuyo ni online'
                  : 'Solo en sucursales, no online'
                : `En ${plural(product.places, 'lugar', 'lugares')}`}
            </Text>
          ))}
      </View>
      <View style={base.price}>
        {sale
          ? sale.wasCents !== null && (
              <Text variant="small" style={base.was}>
                {formatMoney(sale.wasCents)}
              </Text>
            )
          : isFrom && <Text variant="small">desde</Text>}
        <Text variant="price">{formatMoney(cents)}</Text>
      </View>
    </Press>
  );
});

const base = StyleSheet.create({
  text: { flex: 1, gap: 2 },
  name: { fontSize: 15.5, lineHeight: 20 },
  price: { alignItems: 'flex-end' },
  percent: { fontFamily: fonts.title, fontSize: 14, lineHeight: 18 },
  was: { textDecorationLine: 'line-through' },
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
  percent: {
    position: 'absolute',
    top: -4,
    left: -4,
    paddingHorizontal: 6,
    borderRadius: 7,
    backgroundColor: colors.sale,
  },
}));
