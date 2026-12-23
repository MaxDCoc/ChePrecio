import { StyleSheet, View } from 'react-native';
import { formatMoney } from '@/lib/format';
import { space } from '@/theme';
import { Tag } from './Tag';
import { Text } from './Text';

interface Props {
  // Qué es este precio: "En Día, a 300 m"
  title: string;
  cents: number;
  // Lo que va abajo: "$ 10.398 por kilo"
  detail?: string | null;
  stampKey: string;
}

// El precio ganador, como sale de la etiquetadora
export function PriceTag({ title, cents, detail, stampKey }: Props) {
  const amount = formatMoney(cents).replace(/^\$\s/, '');
  return (
    <Tag stampKey={stampKey} style={styles.tag}>
      <Text variant="strong">{title}</Text>
      <View
        style={styles.price}
        accessible
        accessibilityLabel={formatMoney(cents)}
      >
        <Text variant="tag" style={styles.sign}>
          $
        </Text>
        <Text variant="tag" adjustsFontSizeToFit numberOfLines={1}>
          {amount}
        </Text>
      </View>
      {detail && <Text variant="strong">{detail}</Text>}
    </Tag>
  );
}

const styles = StyleSheet.create({
  tag: {
    maxWidth: '100%',
    paddingHorizontal: space.xl,
    paddingVertical: space.m,
  },
  price: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  sign: { fontSize: 30, lineHeight: 42 },
});
