import { StyleSheet, View } from 'react-native';
import type { Comparison, Repair } from '@/api/types';
import { formatNumber, unitName } from '@/lib/format';
import { space, useColors } from '@/theme';
import { Card } from './Card';
import { Notice } from './Notice';
import { Text } from './Text';

export const perOf = (data: Comparison) =>
  data.kind === 'durable' ? 'por año' : data.unit ? unitName(data.unit) : '';

// De dónde salen los números de la comparación
export function ComparisonNotes({
  data,
  shown,
}: {
  data: Comparison;
  shown: number;
}) {
  const rest = data.total > shown && (
    <Text variant="small">
      Estos son los primeros de {formatNumber(data.total)} que comparamos.
    </Text>
  );
  if (data.kind === 'consumable') return rest || null;

  const sources = [
    ...new Set(data.items.map((item) => item.sources).filter(Boolean)),
  ];
  const hasAverages = data.items.some(
    (item) => item.years !== null && !item.isBrandData && !item.isReference,
  );
  const hasEstimates = data.items.some((item) => item.isEstimate);
  const hasReferences = data.items.some((item) => item.isReference);
  const doubts = [
    hasReferences &&
      'nadie midió cuánto duran, es una estimación para este tipo de producto',
    hasAverages && 'sin datos de la marca, usamos el promedio de todas',
    hasEstimates &&
      'en algunas marcas lo estimamos por la edad a la que se llevan a arreglar',
  ].filter(Boolean);
  return (
    <View style={styles.notes}>
      {rest}
      {doubts.length > 0 && (
        <Notice>
          {`“Unos” quiere decir que es aproximado: ${doubts.join('; ')}.`}
        </Notice>
      )}
      {sources.length > 0 && (
        <Text variant="small">Vida útil según {sources.join('; ')}.</Text>
      )}
    </View>
  );
}

export function Repairs({ repairs }: { repairs: Repair[] }) {
  const colors = useColors();
  if (repairs.length === 0) return null;
  return (
    <View style={styles.repairs}>
      <Text variant="heading" accessibilityRole="header">
        Si se rompe, ¿tiene arreglo?
      </Text>
      <Card style={styles.list}>
        {repairs.map((repair) => {
          const percent = Math.round(repair.repairedPercent);
          return (
            <View key={repair.fault} style={styles.repair}>
              <View style={styles.fault}>
                <Text style={styles.name}>{repair.fault}</Text>
                <Text variant="price">{percent}%</Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.line }]}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${percent}%`,
                      backgroundColor:
                        percent >= 50 ? colors.good : colors.soft,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}
        <Text variant="small">
          Cuántos se pudieron arreglar en talleres de reparación comunitarios.
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  notes: { gap: space.m },
  repairs: { gap: space.m },
  list: { gap: space.m },
  repair: { gap: 5 },
  fault: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  name: { flex: 1 },
  track: { height: 7, borderRadius: 4 },
  bar: { height: 7, borderRadius: 4 },
});
