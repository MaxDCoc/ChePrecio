import { useQuery } from '@tanstack/react-query';
import { type ReactElement, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { comparisonQuery } from '@/api/queries';
import type { CategoryKind, Comparison, Repair } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import {
  formatContent,
  formatMoney,
  formatNumber,
  formatYears,
  tidy,
  unitName,
} from '@/lib/format';
import { space } from '@/theme';
import { Chips } from './Chips';
import { type ComparedItem, ComparisonRow } from './ComparisonRow';
import { ErrorMessage, Message } from './Message';
import { Notice } from './Notice';
import { PlaceBar } from './PlaceBar';
import { PriceTag } from './PriceTag';
import { SkeletonRows } from './Skeleton';
import { Text } from './Text';

const ALL_SIZES = -1;
const UNITS = { kg: 'g', l: 'ml', unit: 'unit', m: 'm' } as const;

// Las dos comparaciones se muestran igual: un costo, y de dónde sale
function toItems(data: Comparison): ComparedItem[] {
  if (data.kind === 'consumable') {
    return data.items.map((item) => ({
      ...item,
      cost: item.centsPerUnit,
      detail:
        `${data.unit ? formatContent(item.contentAmount, UNITS[data.unit]) : ''} a ${formatMoney(item.cents)} en ${item.chain}`.trim(),
    }));
  }
  return data.items.map((item) => ({
    ...item,
    cost: item.centsPerYear,
    detail:
      item.years === null
        ? `Sale ${formatMoney(item.cents)}. No sabemos cuánto dura`
        : `Sale ${formatMoney(item.cents)} y dura ${
            item.isBrandData
              ? `${formatYears(item.years)} (${tidy(item.brand ?? 'su marca')})`
              : `unos ${formatYears(item.years)}`
          }`,
  }));
}

interface Props {
  categoryId: number;
  // Si ya se sabe: evita que la pantalla salte al cargar
  kind?: CategoryKind;
  productId?: string;
  isEstimated?: boolean;
  header?: ReactElement;
}

// ¿Cuál me conviene?
export function ComparisonView({
  categoryId,
  kind,
  productId,
  isEstimated,
  header,
}: Props) {
  const place = usePlace();
  const [size, setSize] = useState<number>();
  const query = useQuery(comparisonQuery(categoryId, place, productId, size));
  const { data, error, isPlaceholderData, refetch } = query;

  const items = useMemo(() => (data ? toItems(data) : []), [data]);
  const maxCost = useMemo(
    () => Math.max(1, ...items.map((item) => item.cost ?? 0)),
    [items],
  );
  const best = items.find((item) => item.cost !== null);
  const current = items.find((item) => item.id === productId);
  const per =
    data?.kind === 'durable'
      ? 'por año de uso'
      : data?.unit
        ? unitName(data.unit)
        : '';

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <ComparisonRow
          item={item}
          maxCost={maxCost}
          isCurrent={item.id === productId}
        />
      )}
      style={isPlaceholderData && styles.stale}
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <>
          {header}
          <View style={styles.header}>
            {(data?.kind ?? kind) === 'consumable' && <PlaceBar />}
            {isEstimated && data && (
              <Notice>
                {`Lo comparamos con “${data.category.name}”, que dedujimos por el nombre. A veces nos equivocamos.`}
              </Notice>
            )}
            {data && best?.cost && (
              <>
                <PriceTag
                  title={
                    best.id === productId
                      ? 'Este es el que más conviene'
                      : 'El que más conviene'
                  }
                  cents={best.cost}
                  detail={per}
                  stampKey={`${best.id}-${best.cost}`}
                />
                <View>
                  <Text variant="strong">{tidy(best.name)}</Text>
                  <Text color="inkSoft">
                    {summary(data, best, current, per)}
                  </Text>
                </View>
              </>
            )}
          </View>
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
          {items.length > 0 && <View style={styles.gap} />}
        </>
      }
      ListEmptyComponent={
        error ? (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        ) : data ? (
          <Message
            icon="scale-balance"
            title="No hay con qué compararlo"
            detail={
              place.point
                ? 'Probá con una distancia más grande.'
                : 'Elegí dónde estás para sumar las sucursales.'
            }
          />
        ) : (
          <SkeletonRows />
        )
      }
      ListFooterComponent={
        data && items.length > 0 ? (
          <Footer data={data} shown={items.length} />
        ) : null
      }
    />
  );
}

function summary(
  data: Comparison,
  best: ComparedItem,
  current: ComparedItem | undefined,
  per: string,
): string {
  if (!current) return `${best.detail}.`;
  if (current.id === best.id) {
    return `Comparamos ${formatNumber(data.total)} y ninguno sale menos ${per}.`;
  }
  const place = `El que estás mirando está ${formatNumber(current.rank)}.º de ${formatNumber(data.total)}`;
  if (current.cost === null || !best.cost) return `${place}.`;
  return `${place}: cuesta ${formatMoney(current.cost - best.cost)} más ${per}.`;
}

function Footer({ data, shown }: { data: Comparison; shown: number }) {
  if (data.kind === 'consumable') {
    return (
      <View style={styles.footer}>
        <Rest total={data.total} shown={shown} />
      </View>
    );
  }
  const sources = [
    ...new Set(data.items.map((item) => item.sources).filter(Boolean)),
  ];
  const hasAverages = data.items.some(
    (item) => item.years !== null && !item.isBrandData,
  );
  return (
    <View style={styles.footer}>
      <Rest total={data.total} shown={shown} />
      {hasAverages && (
        <Notice>
          “Unos” quiere decir que no hay datos de esa marca y usamos el
          promedio. Es una guía, no una garantía.
        </Notice>
      )}
      {sources.length > 0 && (
        <Text variant="small">Vida útil según {sources.join('; ')}.</Text>
      )}
      <Text variant="small">
        Los precios son los más bajos que encontramos en todo el país. En “Más
        barato” ves los de cerca tuyo.
      </Text>
      <Repairs repairs={data.repairs} />
    </View>
  );
}

function Rest({ total, shown }: { total: number; shown: number }) {
  if (total <= shown) return null;
  return (
    <Text variant="small">
      Estos son los que más convienen de {formatNumber(total)} que comparamos.
    </Text>
  );
}

function Repairs({ repairs }: { repairs: Repair[] }) {
  if (repairs.length === 0) return null;
  return (
    <View style={styles.repairs}>
      <Text variant="heading">Si se rompe, ¿tiene arreglo?</Text>
      {repairs.map((repair) => (
        <View key={repair.fault} style={styles.repair}>
          <Text style={styles.fault}>{repair.fault}</Text>
          <Text variant="price">{Math.round(repair.repairedPercent)}%</Text>
        </View>
      ))}
      <Text variant="small">
        Cuántos se pudieron arreglar en talleres de reparación comunitarios.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stale: { opacity: 0.55 },
  content: { paddingBottom: space.xl },
  header: { padding: space.l, gap: space.l },
  gap: { height: space.s },
  footer: { padding: space.l, gap: space.l },
  repairs: { gap: space.s, marginTop: space.s },
  repair: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  fault: { flex: 1 },
});
