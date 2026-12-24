import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { categoriesQuery } from '@/api/queries';
import type { CategoryResult } from '@/api/types';
import { Field } from '@/components/Field';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { SectionTitle } from '@/components/Section';
import { Grid } from '@/components/Shelf';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { CategoryTile } from '@/components/Tiles';
import { useDebounced } from '@/hooks/useDebounced';
import { space } from '@/theme';

const GROUPS = [
  { kind: 'durable', title: 'Para la casa, por lo que duran' },
  { kind: 'consumable', title: 'Del súper, por lo que rinden' },
] as const;
const keyOf = (category: CategoryResult) => String(category.id);

export default function CategoriesScreen() {
  const [text, setText] = useState('');
  const settled = useDebounced(text.trim());
  const search = settled.length >= 2 ? settled : undefined;
  const { data, error, isPlaceholderData, refetch } = useQuery(
    categoriesQuery(search),
  );
  return (
    <Page
      title="Para rato"
      pinned={
        <View style={styles.field}>
          <Field
            icon="magnify"
            label="¿Qué querés comparar?"
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
            returnKeyType="search"
          />
        </View>
      }
    >
      <Text color="soft" style={styles.pad}>
        Elegí qué vas a comprar y te decimos cuál rinde o dura más por lo que
        pagás.
      </Text>
      {error && !data ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.length === 0 ? (
        <Message
          icon="magnify-close"
          title={`No tenemos “${search ?? ''}” para comparar`}
          detail="Probá con una palabra más general, como “galletitas” o “heladera”."
        />
      ) : (
        <View style={isPlaceholderData && styles.stale}>
          {GROUPS.map(({ kind, title }) => {
            const categories = data.filter((one) => one.kind === kind);
            if (categories.length === 0) return null;
            return (
              <View key={kind} style={styles.group}>
                <SectionTitle title={title} />
                <View style={styles.pad}>
                  <Grid
                    items={categories}
                    keyOf={keyOf}
                    min={98}
                    render={(category) => <CategoryTile category={category} />}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  field: { paddingHorizontal: space.l, paddingBottom: space.m, maxWidth: 672 },
  pad: { paddingHorizontal: space.l },
  group: { marginTop: space.l },
  stale: { opacity: 0.55 },
});
