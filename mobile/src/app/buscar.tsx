import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { categoriesQuery, searchQuery } from '@/api/queries';
import type { CategoryResult, ProductResult } from '@/api/types';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { ProductRow } from '@/components/ProductRow';
import { Section } from '@/components/Section';
import { Grid, Shelf } from '@/components/Shelf';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { CategoryTile } from '@/components/Tiles';
import { useDebounced } from '@/hooks/useDebounced';
import { useRecents } from '@/hooks/useRecents';
import { space, TOUCH } from '@/theme';

const IDEAS = [
  'Leche',
  'Yerba',
  'Pañales',
  'Tafirol',
  'Desodorante',
  'Notebook',
];

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(q ?? '');
  const search = useDebounced(text.trim());
  const hasSearch = search.length >= 2;
  return (
    <Page
      isNarrow
      title="Buscar"
      pinned={
        <View style={styles.field}>
          <Field
            icon="magnify"
            label="Producto, marca o código de barras"
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
            autoFocus
            inputMode="search"
            returnKeyType="search"
          >
            {text === '' && (
              <Press
                accessibilityLabel="Escanear un código de barras"
                style={styles.scan}
                onPress={() => router.push('/escanear')}
              >
                <Icon name="barcode-scan" />
              </Press>
            )}
          </Field>
        </View>
      }
    >
      {hasSearch ? (
        <Results search={search} onIdea={setText} />
      ) : (
        <Start onIdea={setText} />
      )}
    </Page>
  );
}

function Start({ onIdea }: { onIdea: (text: string) => void }) {
  const recents = useRecents();
  return (
    <>
      <Ideas onIdea={onIdea} />
      {recents.length > 0 && (
        <Section title="Lo que miraste">
          <View style={styles.list}>
            {recents.slice(0, 6).map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </View>
        </Section>
      )}
    </>
  );
}

const Ideas = ({ onIdea }: { onIdea: (text: string) => void }) => (
  <Chips
    label="Búsquedas de ejemplo"
    options={IDEAS.map((idea) => ({ id: idea, label: idea }))}
    selected=""
    onSelect={onIdea}
  />
);

function Results({
  search,
  onIdea,
}: {
  search: string;
  onIdea: (text: string) => void;
}) {
  const products = useQuery(searchQuery(search));
  const { data: categories } = useQuery(categoriesQuery(search));
  const { data, error, isPlaceholderData, refetch } = products;

  if (error && !data) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonRows />;
  if (data.length === 0 && !categories?.length) {
    return (
      <>
        <Message
          icon="magnify-close"
          title={`No encontramos “${search}”`}
          detail="Probá con menos palabras o con la marca sola."
        />
        <Ideas onIdea={onIdea} />
      </>
    );
  }
  return (
    <View style={isPlaceholderData && styles.stale}>
      {categories && categories.length > 0 && (
        <Section title="¿Cuál conviene?">
          <Shelf
            items={categories.slice(0, 5)}
            keyOf={categoryKey}
            width={92}
            min={108}
            render={(category) => <CategoryTile category={category} />}
          />
        </Section>
      )}
      <Section title="Dónde está más barato">
        <View style={styles.grid}>
          <Grid
            items={data}
            keyOf={productKey}
            min={300}
            gap={space.s + 2}
            render={(product) => <ProductRow product={product} />}
          />
        </View>
      </Section>
    </View>
  );
}

const categoryKey = (category: CategoryResult) => String(category.id);
const productKey = (product: ProductResult) => product.id;

const styles = StyleSheet.create({
  field: { paddingHorizontal: space.l, paddingBottom: space.s },
  scan: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: space.l, gap: space.s + 2 },
  grid: { paddingHorizontal: space.l },
  stale: { opacity: 0.55 },
});
