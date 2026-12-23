import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { categoriesQuery, searchQuery } from '@/api/queries';
import type { ProductResult } from '@/api/types';
import { CategoryList } from '@/components/CategoryList';
import { ErrorMessage, Message } from '@/components/Message';
import { ProductRow } from '@/components/ProductRow';
import { Screen } from '@/components/Screen';
import { SearchBar } from '@/components/SearchBar';
import { SkeletonRows } from '@/components/Skeleton';
import { Tag } from '@/components/Tag';
import { Text } from '@/components/Text';
import { useDebounced } from '@/hooks/useDebounced';
import { useRecents } from '@/hooks/useRecents';
import { space } from '@/theme';

const renderProduct = ({ item }: { item: ProductResult }) => (
  <ProductRow product={item} />
);
const keyOf = (product: ProductResult) => product.id;

export default function HomeScreen() {
  const { top } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const isSearching = text.trim().length >= 2;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.screen, { paddingTop: top }]}
    >
      <Screen>
        {isSearching ? <Results text={text.trim()} /> : <Start />}
      </Screen>
      <SearchBar value={text} onChange={setText} />
    </KeyboardAvoidingView>
  );
}

// Lo que se ve al abrir: lo último que se miró y por dónde empezar
function Start() {
  const recents = useRecents();
  const { data, error, refetch } = useQuery(categoriesQuery());
  const byKind = (kind: string) =>
    data?.filter((category) => category.kind === kind) ?? [];

  return (
    <FlatList
      data={recents}
      keyExtractor={keyOf}
      renderItem={renderProduct}
      ListHeaderComponent={
        <View style={styles.hero}>
          <Tag style={styles.brand}>
            <Text variant="price">ChePrecio</Text>
          </Tag>
          <Text variant="title">¿Qué vas a comprar?</Text>
          <Text color="inkSoft">
            Te decimos dónde está más barato y cuál te conviene.
          </Text>
          {recents.length > 0 && (
            <Text variant="heading" style={styles.recents}>
              Lo último que miraste
            </Text>
          )}
        </View>
      }
      ListFooterComponent={
        error ? (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        ) : (
          <>
            <CategoryList
              title="Para todos los días"
              categories={byKind('consumable')}
            />
            <CategoryList
              title="Para que dure"
              categories={byKind('durable')}
            />
          </>
        )
      }
    />
  );
}

function Results({ text }: { text: string }) {
  const search = useDebounced(text);
  const { data, error, refetch, isPlaceholderData } = useQuery(
    searchQuery(search),
  );
  const { data: categories } = useQuery(categoriesQuery(search));

  if (error) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonRows count={8} />;
  return (
    <FlatList
      data={data}
      keyExtractor={keyOf}
      renderItem={renderProduct}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={10}
      style={isPlaceholderData && styles.stale}
      ListHeaderComponent={
        <CategoryList
          title="Comparar todos"
          categories={categories?.slice(0, 4) ?? []}
        />
      }
      ListEmptyComponent={
        <Message
          icon="magnify-close"
          title={`No encontramos “${search}”`}
          detail="Probá con menos palabras, o leé el código de barras."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hero: { padding: space.l, paddingTop: space.xl, gap: space.s },
  brand: {
    paddingHorizontal: space.m,
    paddingVertical: space.xs,
    marginBottom: space.m,
  },
  recents: { marginTop: space.l },
  stale: { opacity: 0.7 },
});
