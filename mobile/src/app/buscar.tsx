import {
  type InfiniteData,
  useInfiniteQuery,
  type UseInfiniteQueryResult,
  useQuery,
} from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { chosenBranchesQuery, foundQuery } from '@/api/queries';
import type { FoundProduct, SearchPage } from '@/api/types';
import { Button } from '@/components/Button';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { FoundRow } from '@/components/FoundRow';
import { Icon } from '@/components/Icon';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { Press } from '@/components/Press';
import { ProductRow } from '@/components/ProductRow';
import { FilterBar, FilterSide } from '@/components/SearchFilters';
import { Section } from '@/components/Section';
import { Grid } from '@/components/Shelf';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useDebounced } from '@/hooks/useDebounced';
import { usePlace } from '@/hooks/usePlace';
import { useRecents } from '@/hooks/useRecents';
import { DEPARTMENTS } from '@/lib/departments';
import { branchName, formatNumber, plural } from '@/lib/format';
import {
  CLEAR,
  countFilters,
  type Filters,
  isEmptySearch,
  readFilters,
  SORTS,
  toAddress,
} from '@/lib/search';
import { radius, space, themed, TOUCH, useIsWide } from '@/theme';

const IDEAS = [
  'Leche',
  'Yerba',
  'Pañales',
  'Tafirol',
  'Desodorante',
  'Notebook',
];

export default function SearchScreen() {
  const isWide = useIsWide();
  const place = usePlace();
  const address = useLocalSearchParams();
  const saved = readFilters(address);
  const change = (next: Partial<Filters>) =>
    router.setParams(toAddress({ ...saved, ...next }));

  // Se escribe acá, y pasa a la dirección cuando se deja de escribir
  const [text, setText] = useState(saved.text);
  const settled = useDebounced(text.trim(), 250);
  useEffect(() => {
    if (settled !== saved.text) change({ text: settled });
    // Solo cuando cambia lo escrito: los filtros se guardan al tocarlos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);
  const filters = { ...saved, text: settled };
  const isEmpty = isEmptySearch(filters);

  const results = useInfiniteQuery({
    ...foundQuery(filters, place),
    enabled: !isEmpty,
  });
  const [first] = results.data?.pages ?? [];
  const filterProps = {
    filters,
    onChange: change,
    marks: first?.priceMarks ?? [],
  };

  return (
    <Page
      title="Búsqueda avanzada"
      search={{ text, onText: setText }}
      onRefresh={results.refetch}
      pinned={
        isWide ? null : (
          <>
            <View style={styles.field}>
              <Field
                icon="magnify"
                label="Producto, marca o código"
                value={text}
                onChangeText={setText}
                onClear={() => setText('')}
                autoFocus={isEmptySearch(saved)}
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
            {!isEmpty && <FilterBar {...filterProps} total={first?.total} />}
          </>
        )
      }
    >
      {isEmpty ? (
        <Start onIdea={setText} onChange={change} />
      ) : (
        <View style={isWide && styles.columns}>
          {isWide && <FilterSide {...filterProps} />}
          <View style={styles.results}>
            {isWide && (
              <Chips
                label="Ordenar por"
                options={SORTS}
                selected={filters.sort}
                onSelect={(sort) => change({ sort })}
                inset={0}
              />
            )}
            <Results
              results={results}
              filters={filters}
              onClear={() => change(CLEAR)}
            />
          </View>
        </View>
      )}
    </Page>
  );
}

function Results({
  results,
  filters,
  onClear,
}: {
  results: UseInfiniteQueryResult<InfiniteData<SearchPage>>;
  filters: Filters;
  onClear: () => void;
}) {
  const isWide = useIsWide();
  const { data, error, isPlaceholderData, refetch } = results;
  if (error && !data) {
    return <ErrorMessage error={error} onRetry={() => void refetch()} />;
  }
  if (!data) return <SkeletonRows />;
  const [{ total, isPartial }] = data.pages;
  const items = data.pages.flatMap((page) => page.items);
  if (total === 0) {
    const hasFilters = countFilters(filters) > 0;
    return (
      <Message
        icon="magnify-close"
        title={
          hasFilters
            ? 'No hay nada con esos filtros'
            : `No encontramos “${filters.text}”`
        }
        detail={
          hasFilters
            ? 'Probá sacando alguno, o buscando más lejos.'
            : 'Probá con menos palabras o con la marca sola.'
        }
        action={
          hasFilters ? { label: 'Borrar filtros', onPress: onClear } : undefined
        }
      />
    );
  }
  return (
    <View
      style={[
        styles.found,
        isWide && styles.foundWide,
        isPlaceholderData && styles.stale,
      ]}
    >
      <View>
        <Text variant="strong" accessibilityLiveRegion="polite">
          {plural(total, 'producto', 'productos')}
          {isPartial && ', entre los más vendidos'}
        </Text>
        {filters.stores.length > 0 ? (
          <OnlyIn stores={filters.stores} />
        ) : (
          <PlaceLine />
        )}
      </View>
      <Grid
        items={items}
        keyOf={keyOf}
        min={310}
        gap={space.s + 2}
        render={(product) => (
          <FoundRow product={product} showUnit={filters.sort === 'unit'} />
        )}
      />
      {results.hasNextPage ? (
        <View style={styles.more}>
          <Button
            kind="quiet"
            label={
              results.isFetchingNextPage
                ? 'Buscando más…'
                : `Ver más (quedan ${formatNumber(total - items.length)})`
            }
            disabled={results.isFetchingNextPage}
            onPress={() => void results.fetchNextPage()}
          />
        </View>
      ) : (
        isPartial && (
          <Text variant="small">
            Son los que se venden en más lugares. Sumá un filtro para ver otros.
          </Text>
        )
      )}
    </View>
  );
}

// Con sucursales elegidas ya no importa qué hay cerca: se dice dónde se busca
function OnlyIn({ stores }: { stores: number[] }) {
  const { data = [] } = useQuery(chosenBranchesQuery(stores, usePlace()));
  const [only] = data;
  return (
    <Text variant="small">
      Solo en{' '}
      {stores.length === 1 && only
        ? branchName(only.chain, only.address)
        : plural(stores.length, 'sucursal', 'sucursales')}
    </Text>
  );
}

const keyOf = (product: FoundProduct) => product.id;

// Antes de elegir nada: por dónde empezar
function Start({
  onIdea,
  onChange,
}: {
  onIdea: (text: string) => void;
  onChange: (change: Partial<Filters>) => void;
}) {
  const recents = useRecents();
  const themedStyles = useStyles();
  return (
    <>
      <Chips
        label="Búsquedas de ejemplo"
        options={IDEAS.map((idea) => ({ id: idea, label: idea }))}
        selected=""
        onSelect={onIdea}
      />
      <Section title="Elegí un rubro">
        <View style={styles.pad}>
          <Grid
            items={DEPARTMENTS}
            keyOf={({ id }) => id}
            min={104}
            gap={space.s + 2}
            render={({ id, name, icon }) => (
              <Press
                accessibilityRole="link"
                depth={0.95}
                style={themedStyles.department}
                onPress={() => onChange({ department: id })}
              >
                <Icon name={icon} size={30} />
                <Text variant="small" color="ink" style={styles.center}>
                  {name}
                </Text>
              </Press>
            )}
          />
        </View>
      </Section>
      <Section title="O empezá por acá">
        <View style={[styles.pad, styles.shortcuts]}>
          <Button
            kind="quiet"
            icon="tag-outline"
            label="Lo más rebajado"
            onPress={() => onChange({ onlyOffers: true, sort: 'discount' })}
          />
          <Button
            kind="quiet"
            icon="trending-up"
            label="Lo más vendido"
            onPress={() => onChange({ sort: 'sold' })}
          />
        </View>
      </Section>
      {recents.length > 0 && (
        <Section title="Lo que miraste">
          <View style={styles.pad}>
            <Grid
              items={recents.slice(0, 6)}
              keyOf={({ id }) => id}
              min={300}
              gap={space.s + 2}
              render={(product) => <ProductRow product={product} />}
            />
          </View>
        </Section>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  field: { paddingHorizontal: space.l, paddingBottom: space.xs },
  scan: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  columns: {
    flexDirection: 'row',
    gap: space.xl,
    paddingHorizontal: space.l,
    paddingTop: space.m,
  },
  results: { flex: 1, minWidth: 0 },
  found: { padding: space.l, paddingTop: space.s, gap: space.m },
  // Al ras del orden y de los filtros
  foundWide: { paddingHorizontal: 0 },
  more: { alignItems: 'center', paddingTop: space.s },
  pad: { paddingHorizontal: space.l },
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  center: { textAlign: 'center' },
  stale: { opacity: 0.55 },
});

const useStyles = themed((colors, { isDark }) => ({
  department: {
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    padding: space.s,
    borderRadius: radius.l,
    borderWidth: isDark ? 1.5 : 0,
    borderColor: colors.cardLine,
    backgroundColor: colors.card,
  },
}));
