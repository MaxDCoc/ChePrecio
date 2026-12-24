import { router } from 'expo-router';
import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  comparisonQuery,
  offersQuery,
  productQuery,
  queryClient,
  rememberPreview,
} from '@/api/queries';
import type {
  CategoryResult,
  IssuerPromotions,
  ProductResult,
  ShopBrand,
} from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { brandColor } from '@/lib/brands';
import { formatMoney, plural, tidy } from '@/lib/format';
import { thumbnail } from '@/lib/image';
import { promoAudience, promoBenefit, promoLimits } from '@/lib/promos';
import { fonts, radius, space, themed, useColors } from '@/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

// La mejor promo de hoy de un banco, billetera o club
export function BankTile({
  bank,
  isMine,
}: {
  bank: IssuerPromotions;
  isMine: boolean;
}) {
  const styles = useStyles();
  // Vienen primero las que valen para cualquiera que lo tenga
  const [best] = bank.promotions;
  const [amount, ...rest] = promoBenefit(best).split(' ');
  const shops = [...new Set(bank.promotions.flatMap((one) => one.shops))];
  const limits = [promoAudience(best), promoLimits(best)]
    .filter(Boolean)
    .join('. ');
  return (
    <Press
      accessibilityRole="link"
      style={[styles.card, base.bank]}
      onPress={() =>
        router.navigate({ pathname: '/promos', params: { con: bank.issuer } })
      }
    >
      {isMine && (
        <View style={styles.mine}>
          <Text variant="small" color="onSun" style={base.bold}>
            Lo tenés
          </Text>
        </View>
      )}
      <View style={base.benefit}>
        <Text variant="display">{amount}</Text>
        <Text variant="price" style={base.word}>
          {best.percentOff ? 'menos' : rest[0]}
        </Text>
      </View>
      <Text variant="strong" numberOfLines={1}>
        {bank.issuer}
      </Text>
      <Text variant="small" numberOfLines={3}>
        {shops.slice(0, 3).join(', ')}
        {shops.length > 3 && ` y ${shops.length - 3} más`}
        {limits ? `. ${limits}` : best.percentOff ? '. Sin tope' : ''}
      </Text>
    </Press>
  );
}

export function CategoryTile({ category }: { category: CategoryResult }) {
  const styles = useStyles();
  const place = usePlace();
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={category.name}
      accessibilityHint="Compara cuál conviene"
      depth={0.94}
      style={base.category}
      onPressIn={() =>
        void queryClient.prefetchQuery(comparisonQuery(category.id, place))
      }
      onPress={() =>
        router.push({
          pathname: '/comparar/[id]',
          params: { id: String(category.id), name: category.name },
        })
      }
    >
      <View style={styles.plate}>
        {category.imageUrl ? (
          <Image
            source={thumbnail(category.imageUrl, 200)}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            transition={120}
            alt=""
          />
        ) : (
          <Icon name="basket-outline" size={32} color="soft" />
        )}
      </View>
      <Text variant="small" color="ink" style={base.center} numberOfLines={2}>
        {category.name}
      </Text>
    </Press>
  );
}

export const RecentTile = memo(function RecentTile({
  product,
}: {
  product: ProductResult;
}) {
  const styles = useStyles();
  const open = useOpenProduct(product);
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${tidy(product.name)}, desde ${formatMoney(product.cents)}`}
      style={[styles.card, base.recent]}
      {...open}
    >
      <ProductImage url={product.imageUrl} size={60} />
      <View style={base.text}>
        <Text variant="small" color="ink" numberOfLines={2}>
          {tidy(product.name)}
        </Text>
        <Text variant="price">{formatMoney(product.cents)}</Text>
      </View>
    </Press>
  );
});

// Empieza a pedirlo al apoyar el dedo: cuando la pantalla abre, ya casi está
export function useOpenProduct(product: ProductResult) {
  const place = usePlace();
  return {
    onPressIn: () => {
      void queryClient.prefetchQuery(productQuery(product.id));
      void queryClient.prefetchQuery(offersQuery(product.id, place));
    },
    onPress: () => {
      rememberPreview(product);
      router.push({ pathname: '/producto/[id]', params: { id: product.id } });
    },
  };
}

export function ShopTile({ shop }: { shop: ShopBrand }) {
  const colors = useColors();
  return (
    <Press
      accessibilityRole="link"
      accessibilityHint="Muestra sus ofertas"
      depth={0.95}
      style={[
        base.shop,
        {
          backgroundColor: brandColor(shop.name),
          borderColor: colors.cardLine,
        },
      ]}
      onPress={() =>
        router.navigate({
          pathname: '/ofertas',
          params: { local: shop.name },
        })
      }
    >
      <Text style={base.shopName} numberOfLines={2}>
        {shop.name}
      </Text>
      <Text style={base.branches}>
        {shop.nearby > 0
          ? `${shop.nearby} cerca`
          : shop.isOnline
            ? 'online'
            : plural(shop.branches, 'sucursal', 'sucursales')}
      </Text>
    </Press>
  );
}

const base = StyleSheet.create({
  bank: { flex: 1, padding: 14 },
  benefit: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  word: { fontSize: 19 },
  bold: { fontFamily: fonts.textBold, fontSize: 13 },
  category: { alignItems: 'center', gap: 7 },
  center: { textAlign: 'center' },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: 10,
    minHeight: 82,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  shop: {
    height: 78,
    padding: 6,
    borderWidth: 1,
    borderRadius: radius.m + 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shopName: {
    color: '#FFFFFF',
    fontFamily: fonts.textBold,
    fontSize: 15.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  branches: {
    color: '#FFFFFF',
    fontFamily: fonts.textMedium,
    fontSize: 12,
    lineHeight: 16,
  },
});

const useStyles = themed((colors, { isDark }) => ({
  card: {
    borderRadius: radius.l,
    borderWidth: isDark ? 1.5 : 0,
    borderColor: colors.cardLine,
    backgroundColor: colors.card,
    overflow: 'hidden',
  },
  mine: {
    position: 'absolute',
    right: 0,
    top: 14,
    zIndex: 1,
    paddingVertical: 3,
    paddingLeft: 11,
    paddingRight: 10,
    borderTopLeftRadius: radius.full,
    borderBottomLeftRadius: radius.full,
    backgroundColor: colors.sun,
  },
  plate: {
    alignSelf: 'stretch',
    aspectRatio: 1.08,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.l - 2,
    borderWidth: 10,
    borderColor: colors.plate,
    backgroundColor: colors.plate,
  },
}));
