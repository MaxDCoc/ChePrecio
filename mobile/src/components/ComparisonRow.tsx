import { router } from 'expo-router';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Comparison } from '@/api/types';
import {
  formatContent,
  formatMoney,
  formatNumber,
  formatYears,
  tidy,
} from '@/lib/format';
import { fonts, space, themed } from '@/theme';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

export interface ComparedItem {
  id: string;
  name: string;
  imageUrl: string | null;
  rank: number;
  // Lo que se compara: el costo por kilo o por año. Vacío si no se sabe.
  cost: number | null;
  cents: number;
  // ¿Sabemos cuánto dura esa marca? De lo que se consume se sabe cuánto trae
  isKnown: boolean;
  detail: string;
}

const UNITS = { kg: 'g', l: 'ml', unit: 'unit', m: 'm' } as const;

// Las dos comparaciones se muestran igual: un costo, y de dónde sale
export function toItems(data: Comparison): ComparedItem[] {
  if (data.kind === 'consumable') {
    return data.items.map((item) => ({
      ...item,
      cost: item.centsPerUnit,
      isKnown: true,
      detail:
        `${data.unit ? formatContent(item.contentAmount, UNITS[data.unit]) : ''} a ${formatMoney(item.cents)} en ${item.chain}`.trim(),
    }));
  }
  return data.items.map((item) => {
    const price = `Sale ${formatMoney(item.cents)} ${item.chain ? `en ${item.chain}` : 'en otras zonas'}`;
    return {
      ...item,
      cost: item.centsPerYear,
      isKnown: item.isBrandData,
      detail:
        item.years === null
          ? `${price}. No sabemos cuánto dura`
          : `${price} y dura ${item.isBrandData && !item.isEstimate ? '' : 'unos '}${formatYears(item.years)}`,
    };
  });
}

interface Props {
  item: ComparedItem;
  // El costo más alto de la lista: su barra ocupa todo el ancho
  maxCost: number;
  // "por kilo", "por año"
  per: string;
  isCurrent: boolean;
}

export const ComparisonRow = memo(function ComparisonRow({
  item,
  maxCost,
  per,
  isCurrent,
}: Props) {
  const styles = useStyles();
  const { rank, cost } = item;
  const name = tidy(item.name);
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`Puesto ${rank}, ${name}${
        cost === null ? '' : `, ${formatMoney(cost)} ${per}`
      }. ${item.detail}${isCurrent ? '. Es el que estás mirando' : ''}`}
      disabled={isCurrent}
      depth={0.985}
      style={[styles.row, isCurrent && styles.current]}
      onPress={() =>
        router.push({ pathname: '/producto/[id]', params: { id: item.id } })
      }
    >
      <Text variant="price" color="soft" style={base.rank}>
        {formatNumber(rank)}
      </Text>
      <ProductImage url={item.imageUrl} size={54} />
      <View style={base.text}>
        {isCurrent && (
          <Text variant="small" color="ink" style={base.mark}>
            El que estás mirando
          </Text>
        )}
        <View style={base.line}>
          <Text variant="body" numberOfLines={2} style={base.name}>
            {name}
          </Text>
          <View style={base.cost}>
            <Text variant="price">
              {cost === null ? '–' : formatMoney(Math.round(cost))}
            </Text>
            {cost !== null && <Text variant="small">{per}</Text>}
          </View>
        </View>
        {cost !== null && (
          <View style={styles.track}>
            <View
              style={[
                styles.bar,
                rank === 1 && styles.best,
                { width: `${Math.min(100, (cost / maxCost) * 100)}%` },
              ]}
            />
          </View>
        )}
        <Text variant="small">{item.detail}</Text>
      </View>
    </Press>
  );
});

const base = StyleSheet.create({
  rank: { minWidth: 22, textAlign: 'center' },
  text: { flex: 1, gap: space.xs },
  mark: { fontFamily: fonts.textBold },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s },
  name: { flex: 1, fontSize: 15.5, lineHeight: 20 },
  cost: { alignItems: 'flex-end' },
});

const useStyles = themed((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.m,
    paddingVertical: space.m,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.card,
  },
  current: { backgroundColor: colors.fairSoft },
  track: { height: 7, borderRadius: 4, backgroundColor: colors.line },
  bar: { height: 7, borderRadius: 4, backgroundColor: colors.soft },
  best: { backgroundColor: colors.good },
}));
