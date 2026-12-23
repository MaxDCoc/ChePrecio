import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Chips } from '@/components/Chips';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useLocate } from '@/hooks/useLocate';
import { setPlace, usePlace } from '@/hooks/usePlace';
import { success } from '@/lib/haptics';
import { CITIES, DISTANCES, type Place } from '@/lib/place';
import { colors, fonts, space, TOUCH } from '@/theme';

const PROBLEMS: Record<string, string> = {
  denied: 'Sin permiso no podemos saber dónde estás. Podés elegir tu ciudad.',
  blocked:
    'La ubicación está bloqueada para ChePrecio. Podés habilitarla en los ajustes del teléfono o elegir tu ciudad.',
  failed: 'No pudimos encontrarte. Probá de nuevo o elegí tu ciudad.',
};

const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function PlaceScreen() {
  const place = usePlace();
  const { bottom } = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const cities = useMemo(
    () => CITIES.filter(({ label }) => fold(label).includes(fold(search))),
    [search],
  );

  const choose = (point: Place['point']) => {
    success();
    setPlace({ ...place, point });
    close();
  };
  const { status, locate } = useLocate((point) =>
    choose({ ...point, label: 'tu ubicación', isCurrent: true }),
  );

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <Screen>
        <FlatList
          data={cities}
          keyExtractor={(city) => city.label}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: bottom + space.xl }}
          renderItem={({ item }) => {
            const isSelected = place.point?.label === item.label;
            return (
              <Pressable
                accessibilityRole="button"
                aria-selected={isSelected}
                style={({ pressed }) => [
                  styles.city,
                  pressed && styles.pressed,
                ]}
                onPress={() => choose(item)}
              >
                <Text variant={isSelected ? 'strong' : 'body'}>
                  {item.label}
                </Text>
                {isSelected && <Icon name="check" color="good" />}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <Text color="inkSoft" style={styles.empty}>
              No está en la lista. Probá con la ciudad grande más cercana.
            </Text>
          }
          ListHeaderComponent={
            <>
              <View style={styles.section}>
                <Button
                  icon="crosshairs-gps"
                  label={
                    status === 'loading' ? 'Buscándote…' : 'Usar mi ubicación'
                  }
                  disabled={status === 'loading'}
                  onPress={() => void locate()}
                />
                {PROBLEMS[status] ? (
                  <Text color="error" accessibilityLiveRegion="polite">
                    {PROBLEMS[status]}
                  </Text>
                ) : (
                  <Text variant="small">
                    Usamos una ubicación aproximada, y solo para buscar
                    sucursales.
                  </Text>
                )}
                {status === 'blocked' && Platform.OS !== 'web' && (
                  <Button
                    kind="quiet"
                    label="Abrir los ajustes"
                    onPress={() => void Linking.openSettings()}
                  />
                )}
              </View>
              <Text variant="heading" style={styles.title}>
                Hasta qué distancia
              </Text>
              <Chips
                label="Hasta qué distancia"
                options={DISTANCES.map((km) => ({ id: km, label: `${km} km` }))}
                selected={place.km}
                onSelect={(km) => setPlace({ ...place, km })}
              />
              <Text variant="heading" style={styles.title}>
                O elegí tu ciudad
              </Text>
              <View style={styles.field}>
                <Icon name="magnify" color="inkSoft" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Buscá tu ciudad"
                  placeholderTextColor={colors.inkSoft}
                  accessibilityLabel="Buscá tu ciudad"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>
              {place.point && (
                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.city,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => choose(null)}
                >
                  <Text>Ver solo tiendas online</Text>
                </Pressable>
              )}
            </>
          }
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  section: { padding: space.l, gap: space.m },
  title: { paddingHorizontal: space.l, paddingTop: space.m },
  field: {
    minHeight: TOUCH,
    margin: space.l,
    marginTop: space.m,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.m,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: space.s,
    fontFamily: fonts.text,
    fontSize: 16,
    color: colors.ink,
    outlineStyle: 'none' as never,
  },
  city: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { backgroundColor: colors.shelf },
  empty: { padding: space.l },
});
