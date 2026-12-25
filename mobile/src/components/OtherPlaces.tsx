import { StyleSheet, View } from 'react-native';
import type { Offer } from '@/api/types';
import { formatDistance, formatMoney } from '@/lib/format';
import { openOffer } from '@/lib/links';
import { fonts, space, TOUCH } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Press } from './Press';
import { Text } from './Text';

// Cuánto sale en otros lugares, en un renglón cada uno
export function OtherPlaces({ offers }: { offers: Offer[] }) {
  return (
    <View>
      <Text variant="small">En otros lugares</Text>
      {offers.map((offer) => {
        const { chain, isOnline, km, cents } = offer;
        const where = isOnline || km === null ? 'online' : formatDistance(km);
        return (
          <Press
            key={`${offer.chainId}-${isOnline}`}
            accessibilityRole="link"
            accessibilityLabel={`${chain}, ${where}: ${formatMoney(cents)}`}
            accessibilityHint={isOnline ? 'Abre la tienda' : 'Abre el mapa'}
            depth={0.985}
            style={styles.row}
            onPress={() => openOffer(offer)}
          >
            <BrandLogo name={chain} size={28} />
            <Text numberOfLines={1} style={styles.where}>
              {chain}
              <Text variant="small">, {where}</Text>
            </Text>
            <Text style={styles.price}>{formatMoney(cents)}</Text>
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  where: { flex: 1 },
  price: { fontFamily: fonts.textBold, fontVariant: ['tabular-nums'] },
});
