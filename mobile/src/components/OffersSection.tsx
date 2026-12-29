import { type UseQueryResult } from '@tanstack/react-query';
import { type ReactNode, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import type { Offer, ProductDetail, ProductOffers } from '@/api/types';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, unitPrice } from '@/lib/format';
import { tick } from '@/lib/haptics';
import { openOffer } from '@/lib/links';
import { bestForMe, bestPromo, priceForMe, usefulPromos } from '@/lib/promos';
import { fonts, radius, space, TOUCH, useColors } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { Button } from './Button';
import { Card } from './Card';
import { Chips } from './Chips';
import { Icon } from './Icon';
import { ErrorMessage, Message } from './Message';
import { describePlace, OfferRow } from './OfferRow';
import { OtherPlaces } from './OtherPlaces';
import { PlaceLine } from './PlaceLine';
import { Press } from './Press';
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

// Cuántos otros lugares se ven sin abrir la lista
const FIRST = 3;

export const offerKey = (offer: Offer) =>
  `${offer.chainId}-${offer.isOnline}-${offer.cents}-${offer.address}`;

interface Props {
  query: UseQueryResult<ProductOffers>;
  product?: ProductDetail;
}

// ¿Dónde está más barato? El mejor precio y unos pocos más. Al abrirla, todos,
// con la dirección y lo que descuenta cada tarjeta.
export function OffersSection({ query, product }: Props) {
  const colors = useColors();
  const place = usePlace();
  const mine = useMyPayments();
  const [filter, setFilter] = useState<Filter>('all');
  const [isOpen, setIsOpen] = useState(false);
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
      {/* Sin ubicación solo hay tiendas online: conviene decirlo siempre */}
      {(!best || !place.point) && <PlaceLine />}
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
        <Card style={isPlaceholderData && styles.stale}>
          <View style={styles.shop}>
            <BrandLogo name={best.chain} size={44} />
            <View style={styles.name}>
              <Text variant="strong" style={styles.chain}>
                {best.chain}
              </Text>
              <Text variant="small">{describePlace(best)}</Text>
            </View>
          </View>
          <View style={styles.price}>
            <PriceTag
              key={offerKey(best)}
              cents={best.cents}
              size={36}
              animated
            />
            <Button
              kind="quiet"
              icon={best.isOnline ? 'open-in-new' : 'directions'}
              label={best.isOnline ? 'Ir a la tienda' : 'Cómo llegar'}
              onPress={() => openOffer(best)}
            />
          </View>
          {product && <UnitPrice cents={best.cents} product={product} />}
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
          {(others.length > 0 || isOpen) && (
            <View style={[styles.others, { borderTopColor: colors.line }]}>
              {isOpen ? (
                <>
                  {place.point && <PlaceLine />}
                  {hasBoth && (
                    <Chips
                      label="Qué precios mostrar"
                      options={[...FILTERS]}
                      selected={filter}
                      onSelect={setFilter}
                      inset={0}
                    />
                  )}
                  {others.map((offer, i) => (
                    <Drop key={offerKey(offer)} turn={i}>
                      <OfferRow
                        offer={offer}
                        bestCents={best.cents}
                        promo={bestPromo(promos, offer)}
                        mine={priceForMe(offer, promos, mine)}
                      />
                    </Drop>
                  ))}
                </>
              ) : (
                <OtherPlaces offers={others.slice(0, FIRST)} />
              )}
            </View>
          )}
          {(others.length > 0 || isOpen) && (
            <Press
              aria-expanded={isOpen}
              style={[styles.toggle, { borderTopColor: colors.line }]}
              onPress={() => {
                tick();
                setIsOpen(!isOpen);
                setFilter('all');
              }}
            >
              <Text variant="strong">
                {isOpen
                  ? 'Ver menos'
                  : others.length > FIRST
                    ? `Ver los ${offers.length} precios`
                    : 'Ver direcciones y descuentos'}
              </Text>
              <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={22} />
            </Press>
          )}
        </Card>
      )}
    </View>
  );
}

// Los renglones caen de a uno al abrir la lista. Los de abajo no se ven
// todavía: esperar más sería perder tiempo.
function Drop({ turn, children }: { turn: number; children: ReactNode }) {
  const isCalm = useReducedMotion();
  return (
    <Animated.View
      style={
        !isCalm && {
          animationName: DROP,
          animationDuration: 240,
          animationDelay: Math.min(turn, 8) * 40,
          animationFillMode: 'both',
          animationTimingFunction: 'ease-out',
        }
      }
    >
      {children}
    </Animated.View>
  );
}

const DROP = {
  from: { opacity: 0, transform: [{ translateY: -12 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }] },
} as const;

// Con qué pagarlo hoy para que salga menos, y de dónde salen los precios
export function OfferPromos({ data }: { data: ProductOffers | undefined }) {
  const promos = useMemo(
    () => usefulPromos(data?.promotions ?? [], data?.offers ?? []),
    [data],
  );
  if (!data || data.offers.length === 0) return null;
  const hasBranches = data.offers.some((offer) => !offer.isOnline);
  return (
    <View>
      <PromoList promos={promos} offers={data.offers} />
      <Text variant="small" style={styles.source}>
        Precios que publican las cadenas, actualizados una vez por día. Pueden
        cambiar en la caja.
        {hasBranches &&
          ' El precio de una sucursal es de ese local: en la web de la cadena puede no estar, o aparecer solo si elegís esa sucursal.'}
      </Text>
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
  shop: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  name: { flex: 1 },
  chain: { fontSize: 19, lineHeight: 24 },
  // Si el precio es largo, el botón baja
  price: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.s,
    marginTop: space.m,
    marginBottom: space.s,
  },
  mine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
    marginTop: space.s,
    borderRadius: radius.m,
  },
  mineText: { flex: 1, lineHeight: 21 },
  bold: { fontFamily: fonts.textBold },
  others: { marginTop: space.m, paddingTop: space.m, borderTopWidth: 1 },
  toggle: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    marginTop: space.xs,
    marginBottom: -space.s,
    borderTopWidth: 1,
  },
  source: { marginTop: space.l },
});
