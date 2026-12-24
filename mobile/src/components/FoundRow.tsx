import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FoundProduct } from '@/api/types';
import { formatDistance, formatMoney, perUnit } from '@/lib/format';
import { summarizeOffer } from '@/lib/promos';
import { fonts } from '@/theme';
import { BrandLogo } from './BrandLogo';
import { ProductRow } from './ProductRow';
import { Text } from './Text';

// Un producto de la búsqueda avanzada, con el lugar donde sale menos
export const FoundRow = memo(function FoundRow({
  product,
  showUnit,
}: {
  product: FoundProduct;
  // Si se ordenó por kilo o litro, ese es el dato que importa
  showUnit: boolean;
}) {
  const { chain, isOnline, km, offer, centsPerUnit, contentUnit } = product;
  const unit =
    centsPerUnit !== null && contentUnit !== null
      ? perUnit(centsPerUnit, contentUnit)
      : null;
  return (
    <ProductRow
      product={product}
      sale={product}
      detail={
        <View style={styles.detail}>
          <View style={styles.shop}>
            <BrandLogo name={chain} size={20} />
            <Text variant="small" style={styles.where}>
              {chain}
              {isOnline || km === null ? ', online' : `, ${formatDistance(km)}`}
            </Text>
          </View>
          {offer && (
            <Text variant="small" color={offer.club ? 'fair' : 'good'}>
              {offer.club
                ? `Socios de ${offer.club}`
                : summarizeOffer(offer.text)}
              : {formatMoney(offer.cents)} c/u
              {offer.club || offer.chain === chain ? '' : ` en ${offer.chain}`}
            </Text>
          )}
          {unit && (
            <Text
              variant="small"
              color={showUnit ? 'ink' : 'soft'}
              style={showUnit && styles.strong}
            >
              {unit}
            </Text>
          )}
        </View>
      }
    />
  );
});

const styles = StyleSheet.create({
  detail: { gap: 3, marginTop: 2 },
  shop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  where: { flex: 1 },
  strong: { fontFamily: fonts.textBold },
});
