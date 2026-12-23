import { useQuery } from '@tanstack/react-query';
import { type ReactElement, useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { offersQuery } from '@/api/queries';
import type { Offer, ProductDetail } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { formatDistance, unitPrice } from '@/lib/format';
import { openOffer } from '@/lib/links';
import { bestPromo, usefulPromos } from '@/lib/promos';
import { colors, space } from '@/theme';
import { Button } from './Button';
import { Chips } from './Chips';
import { ErrorMessage, Message } from './Message';
import { OfferRow } from './OfferRow';
import { PlaceBar } from './PlaceBar';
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

const keyOf = (offer: Offer) =>
  `${offer.chainId}-${offer.isOnline}-${offer.cents}-${offer.address}`;

interface Props {
  productId: string;
  product?: ProductDetail;
  header: ReactElement;
}

// ¿Dónde está más barato?
export function OffersView({ productId, product, header }: Props) {
  const place = usePlace();
  const [filter, setFilter] = useState<Filter>('all');
  const query = useQuery(offersQuery(productId, place));
  const { data, error, isPlaceholderData, refetch, isRefetching } = query;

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
  const best = offers[0];

  return (
    <FlatList
      data={offers}
      keyExtractor={keyOf}
      renderItem={({ item }) => (
        <OfferRow
          offer={item}
          bestCents={best.cents}
          promo={bestPromo(promos, item)}
        />
      )}
      // Mientras cambia de lugar, lo anterior queda a la vista, más apagado
      style={isPlaceholderData && styles.stale}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefetching && !isPlaceholderData}
          onRefresh={() => void refetch()}
          tintColor={colors.ink}
        />
      }
      ListHeaderComponent={
        <>
          {header}
          <View style={styles.header}>
            <PlaceBar />
            {best && (
              <>
                <PriceTag
                  title={`En ${best.chain}, ${
                    best.isOnline || best.km === null
                      ? 'online'
                      : formatDistance(best.km)
                  }`}
                  cents={best.cents}
                  detail={
                    product &&
                    unitPrice(
                      best.cents,
                      product.contentAmount,
                      product.contentUnit,
                    )
                  }
                  stampKey={keyOf(best)}
                />
                <View style={styles.action}>
                  <Button
                    icon={best.isOnline ? 'open-in-new' : 'directions'}
                    label={best.isOnline ? 'Ver en la tienda' : 'Cómo llegar'}
                    onPress={() => openOffer(best)}
                  />
                </View>
              </>
            )}
          </View>
          {hasBoth && (
            <Chips
              label="Qué precios mostrar"
              options={[...FILTERS]}
              selected={filter}
              onSelect={setFilter}
            />
          )}
          {best && <View style={styles.gap} />}
        </>
      }
      ListEmptyComponent={
        error ? (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        ) : data ? (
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
                : 'Elegí dónde estás para buscar en las sucursales.'
            }
          />
        ) : (
          <SkeletonRows />
        )
      }
      ListFooterComponent={
        offers.length > 0 ? (
          <>
            <PromoList promos={promos} offers={offers} />
            <Text variant="small" style={styles.source}>
              Precios que publican las cadenas, actualizados una vez por día.
              Pueden cambiar en la caja.
            </Text>
          </>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  stale: { opacity: 0.55 },
  content: { paddingBottom: space.xl },
  header: { padding: space.l, gap: space.l },
  action: { flexDirection: 'row' },
  gap: { height: space.s },
  source: { padding: space.l },
});
