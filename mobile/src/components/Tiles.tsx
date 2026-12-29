import { router } from 'expo-router';
import { Image } from 'expo-image';
import { type ComponentProps, memo } from 'react';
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
  PricedProduct,
  ProductResult,
  ShopBrand,
} from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, plural, tidy } from '@/lib/format';
import { thumbnail } from '@/lib/image';
import { promoAudience, promoBenefit, promoLimits } from '@/lib/promos';
import { fonts, radius, space, themed } from '@/theme';
import { BrandLogo, LogoRow } from './BrandLogo';
import { Icon } from './Icon';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

// La mejor promo de hoy de un banco, billetera o club, y en qué locales vale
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
      <View style={base.issuer}>
        <BrandLogo name={bank.issuer} size={46} />
        <View style={base.text}>
          <Text variant="strong" numberOfLines={2}>
            {bank.issuer}
          </Text>
          {isMine && (
            <View style={styles.mine}>
              <Text variant="small" color="onSun" style={base.bold}>
                Lo tenés
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={base.benefit}>
        <Text variant="display">{amount}</Text>
        <Text variant="price" style={base.word}>
          {best.percentOff ? 'menos' : rest[0]}
        </Text>
      </View>
      <LogoRow names={shops} size={32} />
      <Text variant="small" numberOfLines={2}>
        {limits || (best.percentOff ? 'Sin tope' : 'Sin interés')}
      </Text>
    </Press>
  );
}

export function CategoryTile({ category }: { category: CategoryResult }) {
  const place = usePlace();
  return (
    <CategoryPlate
      category={category}
      accessibilityRole="link"
      accessibilityHint="Compara cuál conviene"
      onPressIn={() =>
        void queryClient.prefetchQuery(comparisonQuery(category.id, place))
      }
      onPress={() =>
        router.push({
          pathname: '/comparar/[id]',
          params: { id: String(category.id), name: category.name },
        })
      }
    />
  );
}

// La foto y el nombre de una categoría, para lo que haga falta tocarla
export function CategoryPlate({
  category,
  ...press
}: { category: CategoryResult } & Omit<
  ComponentProps<typeof Press>,
  'children' | 'style'
>) {
  const styles = useStyles();
  return (
    <Press
      accessibilityLabel={category.name}
      depth={0.94}
      style={base.category}
      {...press}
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
  product: PricedProduct;
}) {
  const styles = useStyles();
  const open = useOpenProduct(product);
  const cents = product.here?.cents ?? product.cents;
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${tidy(product.name)}, ${formatMoney(cents)}`}
      style={[styles.card, base.recent]}
      {...open}
    >
      <ProductImage url={product.imageUrl} size={60} />
      <View style={base.text}>
        <Text variant="small" color="ink" numberOfLines={2}>
          {tidy(product.name)}
        </Text>
        <Text variant="price">{formatMoney(cents)}</Text>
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
  const styles = useStyles();
  return (
    <Press
      accessibilityRole="link"
      accessibilityHint="Muestra sus ofertas"
      depth={0.95}
      style={[styles.card, base.shop]}
      onPress={() =>
        router.navigate({
          pathname: '/ofertas',
          params: { local: shop.name },
        })
      }
    >
      <BrandLogo name={shop.name} size={54} />
      <Text
        variant="small"
        color="ink"
        style={[base.center, base.shopName]}
        numberOfLines={2}
      >
        {shop.name}
      </Text>
      <Text variant="small" style={base.branches}>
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
  bank: { flex: 1, padding: 14, gap: space.s },
  issuer: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefit: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  word: { fontSize: 19 },
  bold: { fontFamily: fonts.textBold, fontSize: 12.5, lineHeight: 17 },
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
    flex: 1,
    minHeight: 124,
    paddingHorizontal: 6,
    paddingVertical: space.m,
    alignItems: 'center',
  },
  shopName: { fontFamily: fonts.textBold, marginTop: 7, lineHeight: 17 },
  branches: { fontSize: 12.5, lineHeight: 16 },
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
    alignSelf: 'flex-start',
    paddingHorizontal: space.s,
    borderRadius: radius.full,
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
