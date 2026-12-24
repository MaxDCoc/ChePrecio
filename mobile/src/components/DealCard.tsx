import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { rememberPreview } from '@/api/queries';
import type { Deal } from '@/api/types';
import { formatDistance, formatMoney, tidy } from '@/lib/format';
import { radius, space, themed } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Pennant } from './Pennant';
import { Press } from './Press';
import { PriceTag } from './PriceTag';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

interface Props {
  deal: Deal;
  size?: 'large' | 'small';
  // Cuándo le toca caer al banderín. Vacío: ya está colgado.
  delay?: number;
}

const where = ({ chain, isOnline, km }: Deal) =>
  isOnline || km === null
    ? `${chain}, online`
    : `${chain}, ${formatDistance(km)}`;

export const DealCard = memo(function DealCard({
  deal,
  size = 'large',
  delay,
}: Props) {
  const styles = useStyles();
  const isLarge = size === 'large';
  const name = tidy(deal.name);
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${name}, ${formatMoney(deal.cents)}, ${deal.percent}% menos, en ${where(deal)}`}
      style={[styles.card, !isLarge && styles.small]}
      onPress={() => {
        const { id, brand, imageUrl, cents } = deal;
        rememberPreview({ id, brand, imageUrl, cents, name, places: 0 });
        router.push({ pathname: '/producto/[id]', params: { id } });
      }}
    >
      <Pennant
        // Con otra clave vuelve a caer
        key={delay === undefined ? 'still' : 'drop'}
        percent={deal.percent}
        size={size}
        delay={delay}
        animated={delay !== undefined}
      />
      <View style={base.photo}>
        <ProductImage
          url={deal.imageUrl}
          size={isLarge ? 164 : 112}
          hasPlate={false}
        />
      </View>
      <Text
        variant={isLarge ? 'body' : 'small'}
        color="ink"
        numberOfLines={2}
        style={isLarge ? base.name : base.smallName}
      >
        {name}
      </Text>
      <View style={base.prices}>
        <PriceTag
          key={delay === undefined ? 'still' : 'drop'}
          cents={deal.cents}
          size={isLarge ? 33 : 23}
          animated={delay !== undefined}
          delay={(delay ?? 0) + 160}
        />
        <Text variant="small" style={base.was} numberOfLines={1}>
          {formatMoney(deal.wasCents)}
        </Text>
      </View>
      <View style={base.where}>
        <BrandLogo name={deal.chain} size={22} />
        <Text variant="small" numberOfLines={2} style={base.whereText}>
          {where(deal)}
        </Text>
      </View>
    </Press>
  );
});

const base = StyleSheet.create({
  photo: { alignItems: 'flex-start', paddingLeft: '4%', paddingVertical: 4 },
  name: { fontSize: 15.5, lineHeight: 20, minHeight: 40, marginTop: space.s },
  smallName: { minHeight: 38, marginTop: space.xs },
  prices: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    columnGap: 10,
    marginTop: space.s,
  },
  was: { textDecorationLine: 'line-through', fontSize: 15 },
  where: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: space.s,
  },
  whereText: { flex: 1 },
});

const useStyles = themed((colors, { isDark }) => ({
  card: {
    flex: 1,
    overflow: 'hidden',
    padding: 14,
    borderRadius: radius.xl - 2,
    borderWidth: isDark ? 1.5 : 0,
    borderColor: colors.cardLine,
    backgroundColor: colors.card,
  },
  small: { padding: space.m, borderRadius: radius.l },
}));
