import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatMoney, formatNumber, tidy } from '@/lib/format';
import { colors, space } from '@/theme';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

export interface ComparedItem {
  id: string;
  name: string;
  imageUrl: string | null;
  rank: number;
  // Lo que se compara: el costo por kilo o por año. Vacío si no se sabe.
  cost: number | null;
  detail: string;
}

interface Props {
  item: ComparedItem;
  // El costo más alto de la lista: su barra ocupa todo el ancho
  maxCost: number;
  isCurrent: boolean;
}

export const ComparisonRow = memo(function ComparisonRow({
  item,
  maxCost,
  isCurrent,
}: Props) {
  const { rank, cost } = item;
  const name = tidy(item.name);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Puesto ${rank}, ${name}${
        cost === null ? '' : `, ${formatMoney(cost)}`
      }. ${item.detail}${isCurrent ? '. Es el que estás mirando' : ''}`}
      disabled={isCurrent}
      style={({ pressed }) => [
        styles.row,
        isCurrent && styles.current,
        pressed && styles.pressed,
      ]}
      onPress={() =>
        router.push({ pathname: '/producto/[id]', params: { id: item.id } })
      }
    >
      <Text variant="price" style={styles.rank}>
        {formatNumber(rank)}
      </Text>
      <ProductImage url={item.imageUrl} size={48} />
      <View style={styles.text}>
        {isCurrent && (
          <Text variant="small" color="good" style={styles.mark}>
            El que estás mirando
          </Text>
        )}
        <View style={styles.line}>
          <Text variant="strong" numberOfLines={2} style={styles.name}>
            {name}
          </Text>
          <Text variant="price">{cost === null ? '–' : formatMoney(cost)}</Text>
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
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingVertical: space.m,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  current: { backgroundColor: colors.tagSoft },
  pressed: { backgroundColor: colors.shelf },
  rank: { minWidth: 26, textAlign: 'right', color: colors.inkSoft },
  text: { flex: 1, gap: space.xs },
  mark: { fontFamily: 'Asap_700Bold' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s },
  name: { flex: 1 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.shelf },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.inkSoft },
  best: { backgroundColor: colors.good },
});
