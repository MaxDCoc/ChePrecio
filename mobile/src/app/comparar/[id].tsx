import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { comparisonQuery } from '@/api/queries';
import type { Comparison } from '@/api/types';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { ComparisonNotes, perOf, Repairs } from '@/components/ComparisonParts';
import {
  type ComparedItem,
  ComparisonRow,
  toItems,
} from '@/components/ComparisonRow';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { PriceTag } from '@/components/PriceTag';
import { ProductImage } from '@/components/ProductImage';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { usePlace } from '@/hooks/usePlace';
import { formatMoney, formatNumber, formatYears, tidy } from '@/lib/format';
import { space, useIsWide } from '@/theme';

const ALL_SIZES = -1;

export default function CompareScreen() {
  const params = useLocalSearchParams<{
    id: string;
    name?: string;
    producto?: string;
  }>();
  const categoryId = Number(params.id);
  const productId = params.producto;
  const isValid = Number.isInteger(categoryId) && categoryId > 0;
  const isWide = useIsWide();
  const place = usePlace();
  const [size, setSize] = useState<number>();
  const { data, error, isPlaceholderData, refetch } = useQuery({
    ...comparisonQuery(categoryId, place, productId, size),
    enabled: isValid,
  });

  const items = useMemo(() => (data ? toItems(data) : []), [data]);
  const maxCost = useMemo(
    () => Math.max(1, ...items.map((item) => item.cost ?? 0)),
    [items],
  );

  if (!isValid) {
    return (
      <Page>
        <Message icon="magnify-close" title="No existe esa categoría" />
      </Page>
    );
  }
  const name = data?.category.name ?? params.name;
  const best = items.find((item) => item.cost !== null);
  // El primero del que se sabe cuánto dura su marca
  const known = items.find((item) => item.cost !== null && item.isKnown);
  const per = data ? perOf(data) : '';
  return (
    <Page
      title={name ? `${name}: ¿cuál me conviene?` : '¿Cuál me conviene?'}
      onRefresh={refetch}
    >
      {data?.kind === 'durable' && data.sizes.length > 1 && (
        <Chips
          label="Tamaño"
          options={[
            ...data.sizes.map(({ id, label }) => ({ id, label })),
            { id: ALL_SIZES, label: 'Todos' },
          ]}
          selected={data.size ?? ALL_SIZES}
          onSelect={setSize}
        />
      )}
      <View style={styles.place}>
        <PlaceLine />
      </View>
      {!data ? (
        error ? (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonRows />
        )
      ) : items.length === 0 ? (
        <Message
          icon="scale-balance"
          title="No hay con qué compararlo"
          detail={
            place.point
              ? 'Probá con una distancia más grande.'
              : 'Elegí dónde comprás para sumar las sucursales.'
          }
        />
      ) : (
        <View
          style={[
            styles.columns,
            isWide && styles.wide,
            isPlaceholderData && styles.stale,
          ]}
        >
          <View style={[styles.side, isWide && styles.wideSide]}>
            {best && (
              <Best
                data={data}
                best={best}
                known={known}
                productId={productId}
                per={per}
              />
            )}
            {known && known !== best && (
              <Best
                data={data}
                best={known}
                known={known}
                isSecond
                productId={productId}
                per={per}
              />
            )}
            {isWide && data.kind === 'durable' && (
              <Repairs repairs={data.repairs} />
            )}
          </View>
          <View style={styles.main}>
            <Card style={styles.list}>
              {items.map((item) => (
                <ComparisonRow
                  key={item.id}
                  item={item}
                  maxCost={maxCost}
                  per={per}
                  isCurrent={item.id === productId}
                />
              ))}
            </Card>
            <ComparisonNotes data={data} shown={items.length} />
            {!isWide && data.kind === 'durable' && (
              <Repairs repairs={data.repairs} />
            )}
          </View>
        </View>
      )}
    </Page>
  );
}

// El ganador, y por qué. Si no se sabe cuánto dura su marca, solo es el más
// barato: el que más conviene es el primero del que sí se sabe.
function Best({
  data,
  best,
  known,
  isSecond = false,
  productId,
  per,
}: {
  data: Comparison;
  best: ComparedItem;
  known?: ComparedItem;
  isSecond?: boolean;
  productId?: string;
  per: string;
}) {
  const { typicalCents, total } = data;
  const cost = Math.round(best.cost ?? 0);
  const saved = typicalCents
    ? Math.round(100 - (cost * 100) / typicalCents)
    : 0;
  return (
    <Card style={styles.best}>
      <Text variant="heading" accessibilityRole="header">
        {titleOf(best, isSecond, best.id === productId)}
      </Text>
      <View style={styles.winner}>
        <ProductImage url={best.imageUrl} size={96} />
        <View style={styles.text}>
          <Text variant="strong">{tidy(best.name)}</Text>
          <Text variant="small">{best.detail}</Text>
        </View>
      </View>
      <View style={styles.cost}>
        <PriceTag key={best.id} cents={cost} size={40} animated />
        <Text variant="strong">{per}</Text>
      </View>
      <Text variant="small">
        {typicalCents && saved >= 5
          ? `Es ${saved}% menos ${per} que lo normal, que son ${formatMoney(typicalCents)}. Comparamos ${formatNumber(total)}.`
          : `Comparamos ${formatNumber(total)} y ninguno sale menos ${per}.`}
      </Text>
      {!best.isKnown && <Text variant="small">{doubtOf(best, known)}</Text>}
      {best.id !== productId && (
        <Button
          icon="tag-outline"
          label="Dónde está más barato"
          onPress={() =>
            router.push({
              pathname: '/producto/[id]',
              params: { id: best.id },
            })
          }
        />
      )}
    </Card>
  );
}

function titleOf(
  best: ComparedItem,
  isSecond: boolean,
  isViewed: boolean,
): string {
  if (isSecond) return 'De las marcas con datos, el que más conviene';
  const title = best.isKnown ? 'el que más conviene' : 'el más barato por año';
  return isViewed
    ? `El que estás mirando es ${title}`
    : title.replace('el', 'El');
}

// Cuánto tendría que durar para que convenga de verdad
function doubtOf(best: ComparedItem, known?: ComparedItem): string {
  if (!known?.cost) {
    return 'No hay datos de cuánto duran estas marcas: a todas les pusimos el mismo promedio.';
  }
  const years = Math.round((best.cents / known.cost) * 10) / 10;
  return `No sabemos cuánto dura esta marca. Si dura más de ${formatYears(years)}, conviene más que el primero con datos.`;
}

const styles = StyleSheet.create({
  place: { paddingHorizontal: space.l },
  columns: { paddingHorizontal: space.l, paddingTop: space.s, gap: space.l },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  stale: { opacity: 0.55 },
  side: { gap: space.l },
  wideSide: { width: 380 },
  main: { flexGrow: 1, flexShrink: 1, gap: space.l },
  list: { padding: 0 },
  best: { gap: space.m },
  winner: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1, gap: 2 },
  cost: { flexDirection: 'row', alignItems: 'center', gap: space.m },
});
