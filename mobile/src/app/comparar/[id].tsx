import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ComparisonView } from '@/components/ComparisonView';
import { Message } from '@/components/Message';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { space } from '@/theme';

export default function CompareScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const { bottom } = useSafeAreaInsets();
  const categoryId = Number(id);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return <Message icon="magnify-close" title="No existe esa categoría" />;
  }
  return (
    <View style={[styles.screen, { paddingBottom: bottom }]}>
      <Screen>
        <ComparisonView
          categoryId={categoryId}
          header={
            <View style={styles.header}>
              <Text variant="title" accessibilityRole="header">
                {name ? `${name}: ¿cuál me conviene?` : '¿Cuál me conviene?'}
              </Text>
            </View>
          }
        />
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: space.l },
});
