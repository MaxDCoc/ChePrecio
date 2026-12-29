import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  comparisonQuery,
  findPreview,
  offersQuery,
  productQuery,
  queryClient,
} from '@/api/queries';
import type { Comparison, ProductDetail, ProductOffers } from '@/api/types';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ComparisonNotes, perOf, Repairs } from '@/components/ComparisonParts';
import {
  type ComparedItem,
  ComparisonRow,
  toItems,
} from '@/components/ComparisonRow';
import { ExperienceCard } from '@/components/ExperienceCard';
import { ErrorMessage } from '@/components/Message';
import { OfferPromos, OffersSection } from '@/components/OffersSection';
import { Page } from '@/components/Page';
import { ActionBar, ProductActions } from '@/components/ProductActions';
import { ProductImage } from '@/components/ProductImage';
import { Bone } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { BetterChoice, VerdictCard } from '@/components/VerdictCard';
import { usePlace } from '@/hooks/usePlace';
import { addRecent } from '@/hooks/useRecents';
import { formatContent, formatNumber, tidy } from '@/lib/format';
import { judge } from '@/lib/verdict';
import { radius, space, useIsWide } from '@/theme';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isWide = useIsWide();
  const place = usePlace();
  const { data: product, error, refetch } = useQuery(productQuery(id));
  const offers = useQuery(offersQuery(id, place));
  const category = product?.category;
  const comparison = useQuery({
    ...comparisonQuery(category?.id ?? 0, place, id),
    enabled: Boolean(category),
  });
  // Lo que ya se veía en la lista: el nombre y la foto aparecen al instante
  const known = product ?? findPreview(id);

  // "Lo que miraste" guarda el precio que se vio acá
  const isPriced = !offers.isLoading && !offers.isPlaceholderData;
  useEffect(() => {
    if (!product || product.cents === null || !isPriced) return;
    addRecent({ ...toResult(product), here: toHere(offers.data) });
  }, [product, isPriced, offers.data]);

  if (error && !product) {
    return (
      <Page>
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      </Page>
    );
  }

  // El precio al que lo puede comprar. Si cerca no lo vende nadie, el más bajo
  // del país.
  const cents = offers.data?.offers[0]?.cents ?? product?.cents ?? null;
  const isJudging = !product || offers.isLoading || comparison.isLoading;
  const verdict =
    !isJudging && cents !== null
      ? judge(product, cents, comparison.data)
      : null;
  const inList = product && product.cents !== null ? toResult(product) : null;

  const others = product && comparison.data && (
    <Others product={product} data={comparison.data} />
  );
  // Lo primero que se busca: cuánto sale y dónde. En la compu va al costado.
  const prices = <OffersSection query={offers} product={product} />;
  const promos = <OfferPromos data={offers.data} />;
  const experience = product?.category?.kind === 'durable' && (
    <ExperienceCard product={product} />
  );
  return (
    <Page
      onRefresh={() => queryClient.invalidateQueries()}
      footer={!isWide && inList && <ActionBar product={inList} />}
    >
      <View style={[styles.columns, isWide && styles.wide]}>
        <View style={[styles.column, isWide && styles.left]}>
          <View style={styles.header}>
            <ProductImage
              url={known?.imageUrl ?? null}
              size={isWide ? 136 : 108}
            />
            <View style={styles.name}>
              <Text
                variant="heading"
                accessibilityRole="header"
                numberOfLines={5}
              >
                {known ? tidy(known.name) : ' '}
              </Text>
              {product && <Facts product={product} />}
            </View>
          </View>
          {isWide && inList && <ProductActions product={inList} />}
          {!isWide && prices}
          {isJudging ? (
            <Card style={styles.judging} accessibilityLabel="Cargando">
              <Bone height={52} round={radius.m} />
              <Bone height={56} round={radius.m} />
              <Bone height={14} />
              <Bone width="70%" height={14} />
            </Card>
          ) : (
            verdict && <VerdictCard verdict={verdict} />
          )}
          {verdict?.alternative && (
            <BetterChoice alternative={verdict.alternative} />
          )}
          {isWide && others}
          {isWide && experience}
        </View>
        <View style={[styles.column, isWide && styles.right]}>
          {isWide && prices}
          {promos}
          {!isWide && others}
          {!isWide && experience}
        </View>
      </View>
    </Page>
  );
}

const toResult = ({
  id,
  places,
  name,
  brand,
  imageUrl,
  cents,
}: ProductDetail) => ({
  id,
  places,
  name,
  brand,
  imageUrl,
  cents: cents ?? 0,
});

// Vacío: ahí no lo vende nadie. Sin definir: no se pudo saber.
function toHere(data?: ProductOffers) {
  if (!data) return undefined;
  if (data.offers.length === 0) return null;
  const [{ cents, chain, isOnline, km }] = data.offers;
  return { cents, chain, isOnline, km };
}

function Facts({ product }: { product: ProductDetail }) {
  const { brand, contentAmount, contentUnit, category } = product;
  const facts = [
    brand && tidy(brand),
    contentAmount && contentUnit && formatContent(contentAmount, contentUnit),
    category?.name,
  ].filter(Boolean);
  return facts.length > 0 ? (
    <Text variant="small">{facts.join(', ')}</Text>
  ) : null;
}

const SHOWN = 4;

// Solo se dice que convienen si se sabe cuánto duran, o cuánto traen
function titleOf(top: ComparedItem[]): string {
  if (top.every((item) => item.cost === null)) return 'Los más baratos';
  return top.every((item) => item.isKnown)
    ? 'Los que más convienen'
    : 'Los más baratos por año';
}

// Con qué más se puede comparar: los que más convienen y dónde queda este
function Others({
  product,
  data,
}: {
  product: ProductDetail;
  data: Comparison;
}) {
  const items = toItems(data);
  const top = items.slice(0, SHOWN);
  const current = items.find((item) => item.id === product.id);
  const shown = current && !top.includes(current) ? [...top, current] : top;
  const maxCost = Math.max(1, ...items.map((item) => item.cost ?? 0));
  if (items.length < 2) {
    return data.kind === 'durable' ? <Repairs repairs={data.repairs} /> : null;
  }
  return (
    <>
      <View style={styles.others}>
        <Text variant="heading" accessibilityRole="header">
          {`${titleOf(top)} en ${data.category.name.toLowerCase()}`}
        </Text>
        <Card style={styles.list}>
          {shown.map((item) => (
            <ComparisonRow
              key={item.id}
              item={item}
              maxCost={maxCost}
              per={perOf(data)}
              isCurrent={item.id === product.id}
            />
          ))}
        </Card>
        <Button
          kind="quiet"
          icon="scale-balance"
          label={`Comparar los ${formatNumber(data.total)}`}
          onPress={() =>
            router.push({
              pathname: '/comparar/[id]',
              params: {
                id: String(data.category.id),
                name: data.category.name,
                producto: product.id,
              },
            })
          }
        />
      </View>
      {data.kind === 'durable' && (
        <>
          <Repairs repairs={data.repairs} />
          <ComparisonNotes data={data} shown={data.total} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  columns: { paddingHorizontal: space.l, gap: space.xl },
  wide: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xxl },
  column: { gap: space.l, minWidth: 0, flexShrink: 1, flexGrow: 1 },
  left: { flexBasis: 0, flexGrow: 5 },
  right: { flexBasis: 0, flexGrow: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  name: { flex: 1, gap: space.xs },
  judging: { gap: space.l },
  others: { gap: space.m, marginTop: space.s },
  list: { padding: 0 },
});
