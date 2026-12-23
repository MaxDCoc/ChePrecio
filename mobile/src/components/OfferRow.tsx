import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Offer, Promotion } from '@/api/types';
import {
  formatAddress,
  formatDistance,
  formatMoney,
  plural,
} from '@/lib/format';
import { openOffer } from '@/lib/links';
import { promoBenefit, promoIssuers, summarizeOffer } from '@/lib/promos';
import { colors, space } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

interface Props {
  offer: Offer;
  // El precio más bajo de todos, para mostrar cuánto más sale este
  bestCents: number;
  promo?: Promotion;
}

export function describePlace(offer: Offer): string {
  if (offer.isOnline) return 'Tienda online';
  const address = formatAddress(offer.address, offer.locality);
  const distance = offer.km === null ? null : formatDistance(offer.km);
  const others =
    offer.branches > 1
      ? `y ${plural(offer.branches - 1, 'sucursal más', 'sucursales más')}`
      : null;
  return [[address, distance].filter(Boolean).join(', '), others]
    .filter(Boolean)
    .join(' ');
}

export const OfferRow = memo(function OfferRow({
  offer,
  bestCents,
  promo,
}: Props) {
  const extra = offer.cents - bestCents;
  const place = describePlace(offer);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${offer.chain}, ${formatMoney(offer.cents)}. ${place}`}
      accessibilityHint={offer.isOnline ? 'Abre la tienda' : 'Abre el mapa'}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => openOffer(offer)}
    >
      <Icon
        name={offer.isOnline ? 'web' : 'storefront-outline'}
        color="inkSoft"
      />
      <View style={styles.text}>
        <Text variant="strong">{offer.chain}</Text>
        <Text variant="small">{place}</Text>
        {offer.offerText && (
          <Text variant="small" color="good">
            {summarizeOffer(offer.offerText)}
            {offer.offerCents !== null &&
              `: queda en ${formatMoney(offer.offerCents)} cada uno`}
          </Text>
        )}
        {promo && (
          <Text variant="small" color="good">
            Hoy {promoBenefit(promo)} con {promoIssuers(promo)}
          </Text>
        )}
      </View>
      <View style={styles.price}>
        <Text variant="price">{formatMoney(offer.cents)}</Text>
        <Text variant="small" color={extra === 0 ? 'good' : 'inkSoft'}>
          {extra === 0 ? 'El más bajo' : `+ ${formatMoney(extra)}`}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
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
