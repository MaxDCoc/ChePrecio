import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { categoriesQuery, searchQuery } from '@/api/queries';
import type { CategoryResult, ProductResult } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { useDebounced } from '@/hooks/useDebounced';
import { space } from '@/theme';
import { Button } from './Button';
import { ErrorMessage, Message } from './Message';
import { ProductRow } from './ProductRow';
import { Section } from './Section';
import { Grid, Shelf } from './Shelf';
import { SkeletonRows } from './Skeleton';
import { CategoryTile } from './Tiles';

export const openAdvanced = (text = '') =>
  router.push({ pathname: '/buscar', params: text ? { q: text } : {} });

// Lo que se encuentra mientras se escribe en el encabezado, ahí mismo
export function QuickResults({
  text,
  onClose,
}: {
  text: string;
  onClose: () => void;
}) {
  const search = useDebounced(text);
  const place = usePlace();
  const products = useQuery(searchQuery(search, place));
  const { data: categories } = useQuery(categoriesQuery(search));

  // En Android, "atrás" cierra los resultados en vez de salir de la app
  useFocusEffect(
    useCallback(() => {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        onClose();
        return true;
      });
      return () => back.remove();
    }, [onClose]),
  );

  const { data, error, isPlaceholderData, refetch } = products;
  if (error && !data) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonRows />;
  if (data.length === 0 && !categories?.length) {
    return (
      <Message
        icon="magnify-close"
        title={`No encontramos “${search}”`}
        detail="Probá con menos palabras o con la marca sola."
        action={{
          label: 'Ir a la búsqueda avanzada',
          onPress: () => openAdvanced(),
        }}
      />
    );
  }
  return (
    <View
      style={isPlaceholderData && styles.stale}
      accessibilityLiveRegion="polite"
    >
      {data.length > 0 && (
        <Section
          title="Dónde sale menos"
          link={{
            label: 'Ver todos y filtrar',
            href: { pathname: '/buscar', params: { q: search } },
          }}
        >
          <View style={styles.pad}>
            <Grid
              items={data}
              keyOf={productKey}
              min={300}
              rows={8}
              gap={space.s + 2}
              render={(product) => <ProductRow product={product} />}
            />
          </View>
        </Section>
      )}
      {categories && categories.length > 0 && (
        <Section title="¿Cuál conviene?">
          <Shelf
            items={categories.slice(0, 8)}
            keyOf={categoryKey}
            width={92}
            min={108}
            render={(category) => <CategoryTile category={category} />}
          />
        </Section>
      )}
      <View style={[styles.pad, styles.all]}>
        <Button
          icon="tune-variant"
          label="Ver todos y filtrar"
          onPress={() => openAdvanced(search)}
        />
      </View>
    </View>
  );
}

const categoryKey = (category: CategoryResult) => String(category.id);
const productKey = (product: ProductResult) => product.id;

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.l },
  all: { marginTop: space.xl, alignItems: 'flex-start' },
  stale: { opacity: 0.55 },
});
