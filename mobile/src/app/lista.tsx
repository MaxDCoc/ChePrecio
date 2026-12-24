import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { basketQuery } from '@/api/queries';
import type { BasketShop } from '@/api/types';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { ErrorMessage, Message } from '@/components/Message';
import { describePlace } from '@/components/OfferRow';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { Press } from '@/components/Press';
import { PriceTag } from '@/components/PriceTag';
import { ProductImage } from '@/components/ProductImage';
import { SkeletonRows } from '@/components/Skeleton';
import { Stepper } from '@/components/Stepper';
import { Text } from '@/components/Text';
import { addToBasket, clearBasket, useBasket } from '@/hooks/useBasket';
import { useDebounced } from '@/hooks/useDebounced';
import { usePlace } from '@/hooks/usePlace';
import {
  type BasketItem,
  basketKey,
  missingIn,
  splitBasket,
} from '@/lib/basket';
import { brandColor } from '@/lib/brands';
import { formatMoney, plural, tidy } from '@/lib/format';
import { openOffer } from '@/lib/links';
import { radius, space, useColors, useIsWide } from '@/theme';

const FIRST = 5;

export default function BasketScreen() {
  const isWide = useIsWide();
  const items = useBasket();
  const [isClearing, setIsClearing] = useState(false);
  if (items.length === 0) {
    return (
      <Page isNarrow title="Mi lista">
        <Message
          icon="cart-outline"
          title="Tu lista está vacía"
          detail="Sumá lo que vas a comprar y te decimos en qué supermercado sale menos todo junto."
          action={{
            label: 'Buscar un producto',
            onPress: () => router.navigate('/buscar'),
          }}
        />
      </Page>
    );
  }
  return (
    <Page
      title="Mi lista"
      action={{
        icon: 'trash-can-outline',
        label: 'Vaciar la lista',
        onPress: () => setIsClearing(true),
      }}
    >
      {isClearing && (
        <View style={styles.clearing} accessibilityLiveRegion="polite">
          <Text variant="strong" style={styles.question}>
            ¿Vaciar toda la lista?
          </Text>
          <Button
            label="Sí, vaciarla"
            onPress={() => {
              clearBasket();
              setIsClearing(false);
            }}
          />
          <Button
            kind="quiet"
            label="No"
            onPress={() => setIsClearing(false)}
          />
        </View>
      )}
      <View style={[styles.columns, isWide && styles.wide]}>
        <View style={[styles.column, isWide && styles.items]}>
          <Items items={items} />
          <Button
            kind="quiet"
            icon="plus"
            label="Sumar otro producto"
            onPress={() => router.navigate('/buscar')}
          />
        </View>
        <View style={[styles.column, isWide && styles.shops]}>
          <Totals items={items} />
        </View>
      </View>
    </Page>
  );
}

function Items({ items }: { items: BasketItem[] }) {
  const colors = useColors();
  return (
    <Card style={styles.list}>
      {items.map((item, i) => {
        const name = tidy(item.name);
        return (
          <View
            key={item.id}
            style={[
              styles.item,
              i > 0 && { borderTopWidth: 1, borderTopColor: colors.line },
            ]}
          >
            <Press
              accessibilityRole="link"
              accessibilityLabel={name}
              depth={0.985}
              style={styles.product}
              onPress={() =>
                router.push({
                  pathname: '/producto/[id]',
                  params: { id: item.id },
                })
              }
            >
              <ProductImage url={item.imageUrl} size={48} />
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
            </Press>
            <Stepper
              name={name}
              quantity={item.quantity}
              onChange={(change) => addToBasket(item, change)}
            />
          </View>
        );
      })}
    </Card>
  );
}

// Dónde sale menos: todo junto en un lugar, o cada cosa donde conviene
function Totals({ items }: { items: BasketItem[] }) {
  const place = usePlace();
  // Tocar "más" varias veces seguidas no pide un total por toque
  const key = useDebounced(basketKey(items), 350);
  const { data, error, isFetching, refetch } = useQuery(
    basketQuery(key, place),
  );
  const [showAll, setShowAll] = useState(false);
  const split = useMemo(() => splitBasket(data ?? [], items), [data, items]);

  if (error && !data) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonRows count={4} />;
  const [best, ...others] = data;
  if (!best) {
    return (
      <>
        <PlaceLine />
        <Message
          icon="store-search-outline"
          title="No encontramos quién venda tu lista"
          detail={
            place.point
              ? 'Probá con una distancia más grande.'
              : 'Elegí dónde comprás para sumar los supermercados de cerca.'
          }
        />
      </>
    );
  }
  const missing = missingIn(best, items);
  const saved = best.cents - split.cents;
  return (
    <View style={[styles.column, isFetching && styles.stale]}>
      <PlaceLine />
      <Card style={styles.best}>
        <Text variant="heading" accessibilityRole="header">
          Todo junto sale menos en {best.chain}
        </Text>
        <PriceTag key={best.cents} cents={best.cents} size={42} animated />
        <Text variant="small">{describePlace(best)}</Text>
        <Missing items={missing} />
        {!best.isOnline && (
          <Button
            icon="directions"
            label="Cómo llegar"
            onPress={() => openOffer(best)}
          />
        )}
      </Card>

      {missing.length === 0 && split.visits.length > 1 && saved > 0 && (
        <Card style={styles.best}>
          <Text variant="heading" accessibilityRole="header">
            Repartida en {split.visits.length} lugares, {formatMoney(saved)}{' '}
            menos
          </Text>
          {split.visits.map((visit) => (
            <View key={visit.shop.chainId} style={styles.visit}>
              <ShopDot name={visit.shop.chain} isOnline={visit.shop.isOnline} />
              <View style={styles.text}>
                <Text variant="strong">{visit.shop.chain}</Text>
                <Text variant="small">
                  {visit.items.map((item) => tidy(item.name)).join('; ')}
                </Text>
              </View>
              <Text variant="price">{formatMoney(visit.cents)}</Text>
            </View>
          ))}
          <Text variant="small">
            En total, {formatMoney(split.cents)}. Fijate si el viaje lo vale.
          </Text>
        </Card>
      )}

      {others.length > 0 && (
        <Card style={styles.list}>
          {(showAll ? others : others.slice(0, FIRST)).map((shop, i) => (
            <ShopRow
              key={`${shop.chainId}-${shop.isOnline}`}
              shop={shop}
              items={items}
              best={best}
              isBestComplete={missing.length === 0}
              isFirst={i === 0}
            />
          ))}
        </Card>
      )}
      {others.length > FIRST && !showAll && (
        <Button
          kind="quiet"
          label={`Ver los ${data.length} lugares`}
          onPress={() => setShowAll(true)}
        />
      )}
    </View>
  );
}

function Missing({ items }: { items: BasketItem[] }) {
  if (items.length === 0) return null;
  return (
    <Text variant="small" color="bad">
      No tiene {items.map((item) => tidy(item.name)).join('; ')}
    </Text>
  );
}

function ShopDot({ name, isOnline }: { name: string; isOnline: boolean }) {
  return (
    <View style={[styles.dot, { backgroundColor: brandColor(name) }]}>
      <Icon
        name={isOnline ? 'web' : 'storefront-outline'}
        size={19}
        color="plate"
      />
    </View>
  );
}

function ShopRow({
  shop,
  items,
  best,
  isBestComplete,
  isFirst,
}: {
  shop: BasketShop;
  items: BasketItem[];
  best: BasketShop;
  isBestComplete: boolean;
  isFirst: boolean;
}) {
  const colors = useColors();
  const missing = missingIn(shop, items);
  // Si no tienen lo mismo, la diferencia de precio engaña
  const isComparable = isBestComplete && missing.length === 0;
  return (
    <View
      style={[
        styles.visit,
        styles.shop,
        !isFirst && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}
    >
      <ShopDot name={shop.chain} isOnline={shop.isOnline} />
      <View style={styles.text}>
        <Text variant="strong">{shop.chain}</Text>
        <Text variant="small">{describePlace(shop)}</Text>
        {missing.length > 0 && (
          <Text variant="small" color="bad">
            {missing.length === 1
              ? `No tiene ${tidy(missing[0].name)}`
              : `Le faltan ${plural(missing.length, 'producto', 'productos')}`}
          </Text>
        )}
      </View>
      <View style={styles.price}>
        <Text variant="price">{formatMoney(shop.cents)}</Text>
        {isComparable && (
          <Text variant="small">
            + {formatMoney(Math.round((shop.cents - best.cents) / 100) * 100)}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  clearing: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.l,
    paddingBottom: space.m,
  },
  question: { flexGrow: 1 },
  columns: { paddingHorizontal: space.l, paddingTop: space.s, gap: space.l },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  column: { flexGrow: 1, flexShrink: 1, gap: space.m, minWidth: 0 },
  items: { flexBasis: 0, flexGrow: 5 },
  shops: { flexBasis: 0, flexGrow: 6 },
  stale: { opacity: 0.6 },
  list: { paddingVertical: space.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m,
  },
  product: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
  },
  name: { flex: 1, fontSize: 15.5, lineHeight: 20 },
  best: { gap: space.m },
  visit: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  shop: { paddingVertical: space.m },
  text: { flex: 1, gap: 1 },
  price: { alignItems: 'flex-end' },
  dot: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
