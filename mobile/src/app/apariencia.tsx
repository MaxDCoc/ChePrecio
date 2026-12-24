import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dealsQuery } from '@/api/queries';
import { Button } from '@/components/Button';
import { AppIcon } from '@/components/Logo';
import { Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { Segmented } from '@/components/Segmented';
import { Shelf } from '@/components/Shelf';
import { Text } from '@/components/Text';
import { ThemePreview } from '@/components/ThemePreview';
import { useInterests } from '@/hooks/useInterests';
import { usePlace } from '@/hooks/usePlace';
import { success, tick } from '@/lib/haptics';
import { radius, space, type Theme, themed } from '@/theme';
import {
  type Mode,
  setAppearance,
  useAppearance,
  useIsDark,
} from '@/theme/appearance';
import {
  DARK_THEMES,
  type DarkKey,
  LIGHT_THEMES,
  type LightKey,
  THEMES,
} from '@/theme/themes';

const MODES = [
  { id: 'light', label: 'Claro', icon: 'white-balance-sunny' },
  { id: 'dark', label: 'Oscuro', icon: 'weather-night' },
  { id: 'auto', label: 'Automático', icon: 'theme-light-dark' },
] as const;
const TIMES = [
  { id: 'light', label: 'De día' },
  { id: 'dark', label: 'De noche' },
] as const;

const keyOf = (theme: Theme) => theme.key;

export default function AppearanceScreen() {
  const styles = useStyles();
  const chosen = useAppearance();
  const { mode } = chosen;
  const isDarkNow = useIsDark(mode);
  // En automático se eligen dos: la de día y la de noche
  const [time, setTime] = useState<'light' | 'dark'>(
    isDarkNow ? 'dark' : 'light',
  );
  const side = mode === 'auto' ? time : mode;
  // La que se está probando, antes de ponérsela
  const [tried, setTried] = useState<Theme>();
  const place = usePlace();
  const { data: deals } = useQuery(dealsQuery(place, useInterests()));

  const themes = side === 'dark' ? DARK_THEMES : LIGHT_THEMES;
  const current = THEMES[chosen[side]];
  const shown = tried && themes.includes(tried) ? tried : current;
  const isOn = shown.key === current.key;

  const setMode = (next: Mode) => {
    setAppearance({ mode: next });
    setTried(undefined);
  };
  const wear = () => {
    success();
    setAppearance(
      side === 'dark'
        ? { dark: shown.key as DarkKey }
        : { light: shown.key as LightKey },
    );
  };

  return (
    <Page isNarrow title="Apariencia">
      <View style={base.content}>
        <Segmented
          label="Modo"
          options={[...MODES]}
          selected={mode}
          onSelect={setMode}
        />
        {mode === 'auto' && (
          <>
            <Text variant="small">
              Cambia sola cuando tu teléfono pasa a modo oscuro. Elegí una para
              cada momento.
            </Text>
            <Segmented
              label="Momento"
              options={[...TIMES]}
              selected={time}
              onSelect={(next) => {
                setTime(next);
                setTried(undefined);
              }}
            />
          </>
        )}

        <View style={[styles.stage, { backgroundColor: shown.hanger }]}>
          <View style={base.shirt}>
            <Shirt theme={shown} size={132} />
          </View>
          <ThemePreview theme={shown} deal={deals?.[0]} height={352} />
        </View>

        <View style={base.about} accessibilityLiveRegion="polite">
          <View style={base.text}>
            <Text variant="heading">{shown.name}</Text>
            <Text variant="small">
              {shown.shirt ? `${shown.kind}. ` : ''}
              {shown.about}
            </Text>
          </View>
          <Button
            label={
              isOn ? 'Es la tuya' : shown.shirt ? 'Ponérmela' : 'Usar este'
            }
            icon={isOn ? 'check' : undefined}
            disabled={isOn}
            onPress={wear}
          />
        </View>
      </View>

      <Shelf
        items={themes}
        keyOf={keyOf}
        width={104}
        min={82}
        gap={space.s + 2}
        render={(theme) => (
          <Press
            accessibilityRole="radio"
            aria-checked={theme.key === shown.key}
            accessibilityLabel={`${theme.name}, ${theme.kind}`}
            depth={0.94}
            style={base.option}
            onPress={() => {
              tick();
              setTried(theme);
            }}
          >
            <View
              style={[
                styles.hanger,
                { backgroundColor: theme.hanger },
                theme.key === shown.key && styles.selected,
              ]}
            >
              <Shirt theme={theme} size={70} />
            </View>
            <Text variant="small" color="ink" style={base.center}>
              {theme.name}
            </Text>
          </Press>
        )}
      />
    </Page>
  );
}

const Shirt = ({ theme, size }: { theme: Theme; size: number }) =>
  theme.shirt ? (
    <Image
      source={theme.shirt}
      style={{ width: size, height: size * 1.1 }}
      contentFit="contain"
      transition={150}
      alt=""
    />
  ) : (
    <AppIcon size={size * 0.8} />
  );

const base = StyleSheet.create({
  content: {
    paddingHorizontal: space.l,
    paddingTop: space.s,
    paddingBottom: space.l,
    gap: space.m,
  },
  shirt: { flex: 1, alignItems: 'center' },
  about: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1, gap: 2 },
  option: { gap: 6 },
  center: { textAlign: 'center', lineHeight: 17 },
});

const useStyles = themed((colors) => ({
  stage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    padding: space.l,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  hanger: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.l,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  selected: { borderColor: colors.ink },
}));
