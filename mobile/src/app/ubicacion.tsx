import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { MenuRow } from '@/components/MenuRow';
import { goBack, Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { useDebounced } from '@/hooks/useDebounced';
import { useLocate } from '@/hooks/useLocate';
import { setPlace, usePlace } from '@/hooks/usePlace';
import { fold } from '@/lib/format';
import { findPlaces } from '@/lib/georef';
import { success } from '@/lib/haptics';
import { CITIES, DISTANCES, type Place } from '@/lib/place';
import { space } from '@/theme';

const PROBLEMS: Record<string, string> = {
  denied:
    'Sin permiso no podemos saber dónde estás. Podés escribir tu dirección.',
  blocked:
    'La ubicación está bloqueada para ChePrecio. Podés habilitarla en los ajustes o escribir tu dirección.',
  failed: 'No pudimos encontrarte. Probá de nuevo o escribí tu dirección.',
};

export default function PlaceScreen() {
  const place = usePlace();
  const [text, setText] = useState('');
  const search = useDebounced(text.trim(), 350);
  const found = useQuery({
    queryKey: ['places', search],
    queryFn: ({ signal }) => findPlaces(search, signal),
    enabled: search.length >= 4,
    retry: 1,
  });
  const cities = useMemo(
    () =>
      /\d/.test(text)
        ? []
        : CITIES.filter(({ label }) => fold(label).includes(fold(text.trim()))),
    [text],
  );
  // Las ciudades grandes ya están en la app: no se repiten
  const places = (found.data ?? []).filter(
    ({ point }) => !cities.some(({ label }) => label === point.label),
  );

  const choose = (point: Place['point']) => {
    success();
    setPlace({ ...place, point });
    goBack();
  };
  const { status, locate } = useLocate((point) =>
    choose({ ...point, label: 'tu ubicación', isCurrent: true }),
  );

  const isEmpty = cities.length === 0 && places.length === 0;
  return (
    <Page isNarrow title="¿Dónde comprás?">
      <View style={styles.section}>
        <Button
          icon="crosshairs-gps"
          label={status === 'loading' ? 'Buscándote…' : 'Usar mi ubicación'}
          disabled={status === 'loading'}
          onPress={() => void locate()}
        />
        {PROBLEMS[status] ? (
          <Text color="bad" accessibilityLiveRegion="polite">
            {PROBLEMS[status]}
          </Text>
        ) : (
          <Text variant="small">
            Usamos una ubicación aproximada, y solo para buscar sucursales.
          </Text>
        )}
        {status === 'blocked' && Platform.OS !== 'web' && (
          <Button
            kind="quiet"
            label="Abrir los ajustes"
            onPress={() => void Linking.openSettings()}
          />
        )}
        <Text variant="heading" accessibilityRole="header">
          O escribí la dirección
        </Text>
        <Field
          icon="map-search-outline"
          label="Calle y número, o tu ciudad"
          value={text}
          onChangeText={setText}
          onClear={() => setText('')}
          autoComplete="off"
          returnKeyType="search"
        />
        {text === '' && (
          <Text variant="small">
            Por ejemplo: Corrientes 1234, Rosario. O solo Tandil.
          </Text>
        )}
      </View>
      <Text variant="heading" accessibilityRole="header" style={styles.title}>
        Hasta qué distancia
      </Text>
      <Chips
        label="Hasta qué distancia"
        options={DISTANCES.map((km) => ({ id: km, label: `${km} km` }))}
        selected={place.km}
        onSelect={(km) => setPlace({ ...place, km })}
      />
      <View style={styles.section}>
        {isEmpty ? (
          <Text color="soft" accessibilityLiveRegion="polite">
            {found.isFetching || search !== text.trim()
              ? 'Buscando…'
              : found.error
                ? 'No pudimos buscar esa dirección. Probá de nuevo o elegí tu ciudad.'
                : text.trim().length < 4
                  ? 'Seguí escribiendo…'
                  : 'No la encontramos. Probá sin el piso, y con la ciudad después de una coma.'}
          </Text>
        ) : (
          <Card style={styles.list}>
            {places.map(({ point, detail }, i) => (
              <Option
                key={`${point.label}, ${detail}`}
                title={point.label}
                detail={detail}
                isFirst={i === 0}
                isSelected={isSame(place.point, point)}
                onPress={() => choose(point)}
              />
            ))}
            {cities.map((city, i) => (
              <Option
                key={city.label}
                title={city.label}
                isFirst={i === 0 && places.length === 0}
                isSelected={isSame(place.point, city)}
                onPress={() => choose(city)}
              />
            ))}
          </Card>
        )}
        {place.point && (
          <Button
            kind="quiet"
            icon="web"
            label="Ver solo tiendas online"
            onPress={() => choose(null)}
          />
        )}
      </View>
    </Page>
  );
}

const isSame = (a: Place['point'], b: { lat: number; lng: number }) =>
  a?.lat === b.lat && a.lng === b.lng;

const Option = ({
  title,
  detail,
  isFirst,
  isSelected,
  onPress,
}: {
  title: string;
  detail?: string;
  isFirst: boolean;
  isSelected: boolean;
  onPress: () => void;
}) => (
  <MenuRow
    title={title}
    detail={detail}
    isFirst={isFirst}
    onPress={onPress}
    end={isSelected ? <Icon name="check-circle" color="good" /> : <View />}
  />
);

const styles = StyleSheet.create({
  section: { padding: space.l, paddingTop: space.s, gap: space.m },
  title: { paddingHorizontal: space.l, paddingTop: space.s },
  list: { paddingVertical: space.xs },
});
