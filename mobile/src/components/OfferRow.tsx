import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Offer, Promotion } from '@/api/types';
import { brandColor } from '@/lib/brands';
import {
  formatAddress,
  formatDistance,
  formatMoney,
  plural,
} from '@/lib/format';
import { openOffer } from '@/lib/links';
import {
  type MyPrice,
  promoBenefit,
  promoIssuers,
  summarizeOffer,
} from '@/lib/promos';
import { fonts, space, themed } from '@/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props {
  offer: Offer;
  // El precio más bajo de todos, para mostrar cuánto más sale este
  bestCents: number;
  promo?: Promotion;
  // Lo que termina pagando con lo que tiene
  mine?: MyPrice | null;
}

type Where = Pick<Offer, 'isOnline' | 'address' | 'locality' | 'km'> & {
  branches?: number;
};

export function describePlace(offer: Where): string {
  if (offer.isOnline) return 'Tienda online';
  const address = formatAddress(offer.address, offer.locality);
  const distance = offer.km === null ? null : formatDistance(offer.km);
  const others =
    offer.branches && offer.branches > 1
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
  mine,
}: Props) {
  const styles = useStyles();
  // En pesos justos: por centavos no se elige a dónde ir
  const extra = Math.round((offer.cents - bestCents) / 100) * 100;
  const place = describePlace(offer);
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${offer.chain}, ${formatMoney(offer.cents)}. ${place}`}
      accessibilityHint={offer.isOnline ? 'Abre la tienda' : 'Abre el mapa'}
      depth={0.985}
      style={styles.row}
      onPress={() => openOffer(offer)}
    >
      <View style={[base.dot, { backgroundColor: brandColor(offer.chain) }]}>
        <Icon
          name={offer.isOnline ? 'web' : 'storefront-outline'}
          size={19}
          color="plate"
        />
      </View>
      <View style={base.text}>
        <Text variant="strong">{offer.chain}</Text>
        <Text variant="small">{place}</Text>
        {offer.offerText && <ClubOffer offer={offer} />}
        {mine ? (
          <Text variant="small" color="good" style={base.bold}>
            Con {mine.issuer} te queda en {formatMoney(mine.cents)}
          </Text>
        ) : (
          promo && (
            <Text variant="small" color="good">
              Hoy {promoBenefit(promo)}
              {promo.percentOff ? ' menos' : ''} con {promoIssuers(promo)}
            </Text>
          )
        )}
      </View>
      <View style={base.price}>
        <Text variant="price">{formatMoney(offer.cents)}</Text>
        <Text variant="small" color={extra === 0 ? 'good' : 'soft'}>
          {extra === 0 ? 'El más bajo' : `+ ${formatMoney(extra)}`}
        </Text>
      </View>
    </Press>
  );
});

// Una oferta con condición. Si es solo para socios, se dice de qué club.
function ClubOffer({ offer }: { offer: Offer }) {
  const styles = useStyles();
  const { offerText, offerCents, club } = offer;
  if (!offerText) return null;
  const price =
    offerCents !== null && `queda en ${formatMoney(offerCents)} cada uno`;
  if (!club) {
    return (
      <Text variant="small" color="good">
        {summarizeOffer(offerText)}
        {price && `: ${price}`}
      </Text>
    );
  }
  return (
    <View style={styles.club}>
      <Icon name="card-account-details-star-outline" size={17} color="fair" />
      <Text variant="small" color="fair" style={base.text}>
        Socios de {club}:{' '}
        {price
          ? `les ${price}`
          : summarizeOffer(offerText).replace(/^./, (c) => c.toLowerCase())}
      </Text>
    </View>
  );
}

const base = StyleSheet.create({
  dot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  bold: { fontFamily: fonts.textBold },
  price: { alignItems: 'flex-end' },
});

const useStyles = themed((colors) => ({
  row: {
    flexDirection: 'row',
    gap: space.m,
    paddingVertical: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  club: {
    flexDirection: 'row',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: space.s,
    paddingVertical: 3,
    marginTop: 2,
    borderRadius: 8,
    backgroundColor: colors.fairSoft,
  },
}));
