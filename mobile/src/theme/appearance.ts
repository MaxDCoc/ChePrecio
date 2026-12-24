import { useColorScheme } from 'react-native';
import { createStored } from '@/hooks/useStored';
import { type DarkKey, type LightKey, type Theme, THEMES } from './themes';

export type Mode = 'light' | 'dark' | 'auto';

export interface Appearance {
  mode: Mode;
  // El tema elegido para cada modo: con "auto" cambia solo entre los dos
  light: LightKey;
  dark: DarkKey;
}

export const appearanceStore = createStored<Appearance>('appearance', {
  mode: 'auto',
  light: 'claro',
  dark: 'oscuro',
});

export const appearanceReady = appearanceStore.ready;
export const useAppearance = appearanceStore.useStored;
export const setAppearance = (change: Partial<Appearance>) =>
  appearanceStore.set({ ...appearanceStore.get(), ...change });

export function useIsDark(mode: Mode): boolean {
  const system = useColorScheme();
  return mode === 'auto' ? system === 'dark' : mode === 'dark';
}

export function useChosenTheme(): Theme {
  const appearance = useAppearance();
  const isDark = useIsDark(appearance.mode);
  return THEMES[isDark ? appearance.dark : appearance.light];
}
