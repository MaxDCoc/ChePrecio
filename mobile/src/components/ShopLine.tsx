import { StyleSheet, View } from 'react-native';
import type { ListedProduct } from '@/api/types';
import { formatDistance } from '@/lib/format';
import { BrandLogo } from './BrandLogo';
import { Text } from './Text';

type Shop = Omit<NonNullable<ListedProduct['here']>, 'cents'>;

// En qué lugar está ese precio: "Vea, 300 m" o "Coto, online"
export function ShopLine({ shop: { chain, isOnline, km } }: { shop: Shop }) {
  return (
    <View style={styles.shop}>
      <BrandLogo name={chain} size={20} />
      <Text variant="small" style={styles.text}>
        {chain}
        {isOnline || km === null ? ', online' : `, ${formatDistance(km)}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  shop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  text: { flex: 1 },
});
