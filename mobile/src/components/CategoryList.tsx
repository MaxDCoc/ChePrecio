import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { comparisonQuery, queryClient } from '@/api/queries';
import type { CategoryResult } from '@/api/types';
import { usePlace } from '@/hooks/usePlace';
import { colors, space, TOUCH } from '@/theme';
import { Text } from './Text';

interface Props {
  title: string;
  categories: CategoryResult[];
}

// Atajos para comparar sin tener un producto en la mano
export function CategoryList({ title, categories }: Props) {
  const place = usePlace();
  if (categories.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="heading">{title}</Text>
      <View style={styles.list}>
        {categories.map((category) => (
          <Pressable
            key={category.id}
            accessibilityRole="link"
            accessibilityHint="Compara cuál conviene"
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            onPressIn={() =>
              void queryClient.prefetchQuery(
                comparisonQuery(category.id, place),
              )
            }
            onPress={() =>
              router.push({
                pathname: '/comparar/[id]',
                params: { id: String(category.id), name: category.name },
              })
            }
          >
            <Text variant="strong">{category.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { padding: space.l, gap: space.m },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  item: {
    minHeight: TOUCH,
    justifyContent: 'center',
    paddingHorizontal: space.m,
    borderRadius: 6,
    backgroundColor: colors.paper,
    // El canto de la etiqueta que va en el estante
    borderBottomWidth: 3,
    borderBottomColor: colors.line,
  },
  pressed: { backgroundColor: colors.tagSoft },
});
