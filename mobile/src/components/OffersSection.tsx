import { type UseQueryResult } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Offer, ProductDetail, ProductOffers } from '@/api/types';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, unitPrice } from '@/lib/format';
import { openOffer } from '@/lib/links';
import { bestForMe, bestPromo, priceForMe, usefulPromos } from '@/lib/promos';
import { fonts, radius, space, useColors } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Chips } from './Chips';
import { Icon } from './Icon';
import { ErrorMessage, Message } from './Message';
import { describePlace, OfferRow } from './OfferRow';
import { PlaceLine } from './PlaceLine';
import { PriceTag } from './PriceTag';
import { PromoList } from './PromoList';
import { SkeletonRows } from './Skeleton';
import { Text } from './Text';

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'near', label: 'Cerca' },
  { id: 'online', label: 'Online' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

const FIRST = 4;

export const offerKey = (offer: Offer) =>
  `${offer.chainId}-${offer.isOnline}-${offer.cents}-${offer.address}`;

interface Props {
  query: UseQueryResult<ProductOffers>;
  product?: ProductDetail;
}

// ¿Dónde está más barato?
export function OffersSection({ query, product }: Props) {
  const colors = useColors();
  const place = usePlace();
  const mine = useMyPayments();
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const { data, error, isPlaceholderData, refetch } = query;

  const all = data?.offers;
  const hasBoth =
    Boolean(all?.some((offer) => offer.isOnline)) &&
    Boolean(all?.some((offer) => !offer.isOnline));
  const offers = useMemo(
    () =>
      (all ?? []).filter(
        (offer) =>
          !hasBoth ||
          filter === 'all' ||
          offer.isOnline === (filter === 'online'),
      ),
    [all, filter, hasBoth],
  );
  const promos = useMemo(
    () => usefulPromos(data?.promotions ?? [], offers),
    [data, offers],
  );
  const [best, ...others] = offers;
  const myBest = best ? bestForMe(offers, promos, mine) : null;

  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        ¿Dónde está más barato?
      </Text>
      <PlaceLine />
      {hasBoth && (
        <Chips
          label="Qué precios mostrar"
          options={[...FILTERS]}
          selected={filter}
          onSelect={setFilter}
          inset={0}
        />
      )}
      {error && !data ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows count={3} />
      ) : !best ? (
        <Message
          icon="store-search-outline"
          title={
            place.point
              ? `Nadie lo vende a ${place.km} km ni online`
              : 'Ninguna tienda online lo vende'
          }
          detail={
            place.point
              ? 'Probá con una distancia más grande.'
              : 'Elegí dónde comprás para buscar en las sucursales.'
          }
        />
      ) : (
        // Mientras cambia de lugar, lo anterior queda a la vista, más apagado
        <View style={isPlaceholderData && styles.stale}>
          <Card>
            <View style={styles.best}>
              <Text variant="strong" style={styles.chain}>
                En {best.chain}
              </Text>
              <Text variant="small">{describePlace(best)}</Text>
              <View style={styles.tag}>
                <PriceTag
                  key={offerKey(best)}
                  cents={best.cents}
                  size={42}
                  animated
                />
              </View>
              {product && <UnitPrice cents={best.cents} product={product} />}
            </View>
            {myBest && (
              <View style={[styles.mine, { backgroundColor: colors.goodSoft }]}>
                <Icon name="credit-card-check-outline" color="good" />
                <Text color="good" style={styles.mineText}>
                  Con {myBest.issuer} en {myBest.offer.chain} te queda en{' '}
                  <Text color="good" style={styles.bold}>
                    {formatMoney(myBest.cents)}
                  </Text>
                </Text>
              </View>
            )}
            <Button
              icon={best.isOnline ? 'open-in-new' : 'directions'}
              label={best.isOnline ? 'Ver en la tienda' : 'Cómo llegar'}
              onPress={() => openOffer(best)}
            />
            {others.length > 0 && (
              <View style={styles.others}>
                {(showAll ? others : others.slice(0, FIRST)).map((offer) => (
                  <OfferRow
                    key={offerKey(offer)}
                    offer={offer}
                    bestCents={best.cents}
                    promo={bestPromo(promos, offer)}
                    mine={priceForMe(offer, promos, mine)}
                  />
                ))}
              </View>
            )}
            {others.length > FIRST && !showAll && (
              <Button
                kind="quiet"
                label={`Ver los ${offers.length} precios`}
                onPress={() => setShowAll(true)}
              />
            )}
          </Card>
          <PromoList promos={promos} offers={offers} />
          <Text variant="small" style={styles.source}>
            Precios que publican las cadenas, actualizados una vez por día.
            Pueden cambiar en la caja.
          </Text>
        </View>
      )}
    </View>
  );
}

function UnitPrice({
  cents,
  product,
}: {
  cents: number;
  product: ProductDetail;
}) {
  const text = unitPrice(cents, product.contentAmount, product.contentUnit);
  return text && <Text variant="small">{text}</Text>;
}

const styles = StyleSheet.create({
  section: { gap: space.s },
  stale: { opacity: 0.55 },
  best: { gap: 2, marginBottom: space.l },
  chain: { fontSize: 19, lineHeight: 24 },
  tag: { marginVertical: space.s },
  mine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
    marginBottom: space.m,
    borderRadius: radius.m,
  },
  mineText: { flex: 1, lineHeight: 21 },
  bold: { fontFamily: fonts.textBold },
  others: { marginTop: space.l, marginBottom: space.xs },
  source: { marginTop: space.l },
});
