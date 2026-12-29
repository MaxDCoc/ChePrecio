import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FoundProduct } from '@/api/types';
import { formatMoney, perUnit } from '@/lib/format';
import { summarizeOffer } from '@/lib/promos';
import { fonts } from '@/theme';
import { ProductRow } from './ProductRow';
import { ShopLine } from './ShopLine';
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
  const { chain, offer, centsPerUnit, contentUnit } = product;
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
          <ShopLine shop={product} />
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
  detail: { gap: 3 },
  strong: { fontFamily: fonts.textBold },
});
