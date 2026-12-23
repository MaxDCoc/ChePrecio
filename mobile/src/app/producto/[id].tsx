import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  comparisonQuery,
  findPreview,
  productQuery,
  queryClient,
} from '@/api/queries';
import type { ProductDetail } from '@/api/types';
import { ComparisonView } from '@/components/ComparisonView';
import { ErrorMessage, Message } from '@/components/Message';
import { OffersView } from '@/components/OffersView';
import { ProductImage } from '@/components/ProductImage';
import { RailTabs } from '@/components/RailTabs';
import { Screen } from '@/components/Screen';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { usePlace } from '@/hooks/usePlace';
import { addRecent } from '@/hooks/useRecents';
import { tidy } from '@/lib/format';
import { space } from '@/theme';

type Tab = 'offers' | 'comparison';
const TABS: { id: Tab; label: string }[] = [
  { id: 'offers', label: 'Más barato' },
  { id: 'comparison', label: 'Cuál conviene' },
];

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('offers');
  const { data: product, error, refetch } = useQuery(productQuery(id));
  // Lo que ya se veía en la lista: el nombre y la foto aparecen al instante
  const known = product ?? findPreview(id);

  useEffect(() => {
    if (product && product.cents !== null) {
      const { places, name, brand, imageUrl, cents } = product;
      addRecent({ id: product.id, places, name, brand, imageUrl, cents });
    }
  }, [product]);

  // La otra pestaña se va pidiendo: al tocarla, ya está
  const place = usePlace();
  const categoryId = product?.category?.id;
  useEffect(() => {
    if (categoryId === undefined) return;
    void queryClient.prefetchQuery(comparisonQuery(categoryId, place, id));
  }, [categoryId, place, id]);

  if (error && !known) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }

  const header = (
    <View style={styles.header}>
      <View style={styles.product}>
        <ProductImage url={known?.imageUrl ?? null} size={72} />
        <Text variant="strong" style={styles.name} numberOfLines={4}>
          {known ? tidy(known.name) : ' '}
        </Text>
      </View>
      <Text variant="title" accessibilityRole="header">
        {tab === 'offers' ? '¿Dónde está más barato?' : '¿Cuál me conviene?'}
      </Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <Screen>
        {tab === 'offers' ? (
          <OffersView productId={id} product={product} header={header} />
        ) : (
          <Comparison product={product} header={header} />
        )}
      </Screen>
      <RailTabs tabs={TABS} selected={tab} onSelect={setTab} />
    </View>
  );
}

function Comparison({
  product,
  header,
}: {
  product?: ProductDetail;
  header: React.ReactElement;
}) {
  if (product?.category) {
    return (
      <ComparisonView
        categoryId={product.category.id}
        kind={product.category.kind}
        productId={product.id}
        isEstimated={product.category.isEstimated}
        header={header}
      />
    );
  }
  return (
    <>
      {header}
      {product ? (
        <Message
          icon="scale-balance"
          title="Todavía no sabemos con qué compararlo"
          detail="Este producto no tiene categoría. Podés ver dónde está más barato."
        />
      ) : (
        <SkeletonRows />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: space.l, gap: space.l },
  product: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  name: { flex: 1 },
});
