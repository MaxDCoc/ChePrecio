import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { answerTutorial, useAsksTutorial } from '@/hooks/useTutorial';
import { space, useIsWide } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Sun } from './Logo';
import { Text } from './Text';

// Una pregunta en el inicio, que no tapa nada. Al contestarla no vuelve.
export function FirstTime() {
  const isWide = useIsWide();
  if (!useAsksTutorial()) return null;
  return (
    <Animated.View exiting={FadeOut.duration(160)} style={styles.place}>
      <Card style={[styles.card, isWide && styles.row]}>
        <View style={[styles.ask, isWide && styles.text]}>
          <Sun size={42} />
          <View style={styles.text}>
            <Text variant="strong" accessibilityRole="header">
              ¿Primera vez acá?
            </Text>
            <Text variant="small">
              Aprendé a usarla jugando. También queda en Mi perfil.
            </Text>
          </View>
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label="Mostrame"
              onPress={() => router.navigate('/como-funciona')}
            />
          </View>
          <View style={styles.action}>
            <Button
              kind="quiet"
              label="Ya la conozco"
              onPress={answerTutorial}
            />
          </View>
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { paddingHorizontal: space.l, paddingTop: space.m },
  card: { padding: space.m, gap: space.m },
  row: { flexDirection: 'row', alignItems: 'center' },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  action: { flexGrow: 1 },
});
