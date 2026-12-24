import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useAccount } from '@/account';
import { productQuery } from '@/api/queries';
import { ItemForm } from '@/components/ItemForm';
import { ErrorMessage, Message } from '@/components/Message';
import { NeedsAccount } from '@/components/NeedsAccount';
import { Page } from '@/components/Page';
import { SkeletonRows } from '@/components/Skeleton';
import { useItems } from '@/hooks/useItems';
import { itemName } from '@/lib/items';

const NEW = 'nueva';

// Sumar algo ("nueva"), quizás desde un producto, o corregir lo que ya está
export default function ItemScreen() {
  const { id, producto } = useLocalSearchParams<{
    id: string;
    producto?: string;
  }>();
  const account = useAccount();
  const isNew = id === NEW;
  const items = useItems();
  const product = useQuery({
    ...productQuery(producto ?? ''),
    enabled: isNew && producto !== undefined,
  });

  if (!account) {
    return (
      <Page isNarrow title="¿Cuánto te duró?">
        <NeedsAccount
          icon="calendar-clock"
          title="Contalo con tu cuenta"
          detail="Así cada uno cuenta una sola vez, y podés corregirlo cuando quieras."
          back={producto ? `/cosas/nueva?producto=${producto}` : '/cosas/nueva'}
        />
      </Page>
    );
  }
  if (isNew && !producto) return <ItemForm />;

  const query = isNew ? product : items;
  if (!query.data) {
    return (
      <Page isNarrow title="¿Cuánto te duró?">
        {query.error ? (
          <ErrorMessage
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SkeletonRows />
        )}
      </Page>
    );
  }
  if (isNew) {
    const { category, brand, name, imageUrl } = product.data!;
    // Sin categoría, o con algo que no dura años, se elige a mano
    if (category?.kind !== 'durable') return <ItemForm />;
    return (
      <ItemForm
        start={{
          productId: producto,
          category,
          brand: brand ? { id: 0, name: brand } : null,
          name,
          imageUrl,
        }}
      />
    );
  }
  const item = items.data?.find((one) => one.id === id);
  if (!item) {
    return (
      <Page isNarrow title="¿Cuánto te duró?">
        <Message icon="magnify-close" title="Eso ya no está entre tus cosas" />
      </Page>
    );
  }
  return (
    <ItemForm
      key={item.id}
      item={item}
      start={{
        productId: item.product?.id,
        category: item.category,
        brand: item.brand,
        name: itemName(item),
        imageUrl: item.imageUrl,
      }}
    />
  );
}
