import { StyleSheet, View } from 'react-native';
import { InterestPicker } from '@/components/InterestPicker';
import { Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { space } from '@/theme';

export default function InterestsScreen() {
  return (
    <Page isNarrow title="Qué querés ver">
      <View style={styles.content}>
        <Text color="soft">
          Marcá lo que te interesa y sus ofertas aparecen primero. Lo demás
          sigue estando, más abajo.
        </Text>
        <InterestPicker />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
});
