import { ChangaOne_400Regular } from '@expo-google-fonts/changa-one/400Regular';
import { EncodeSansSemiCondensed_500Medium } from '@expo-google-fonts/encode-sans-semi-condensed/500Medium';
import { EncodeSansSemiCondensed_600SemiBold } from '@expo-google-fonts/encode-sans-semi-condensed/600SemiBold';
import { EncodeSansSemiCondensed_700Bold } from '@expo-google-fonts/encode-sans-semi-condensed/700Bold';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, SplashScreen, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { setOnRecovery, startAccount } from '@/account';
import { startAlerts } from '@/alerts/phone';
import { queryClient } from '@/api/queries';
import { Splash } from '@/components/Splash';
import { refreshPlace } from '@/hooks/usePlace';
import { setEntranceDone } from '@/hooks/useEntrance';
import { ThemeProvider } from '@/theme';
import { appearanceReady, useChosenTheme } from '@/theme/appearance';
import '@/web.css';

export { Crash as ErrorBoundary } from '@/components/Crash';

// Si se entra por un enlace a un producto, atrás queda el inicio
export const unstable_settings = { initialRouteName: '(tabs)' };

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ChangaOne_400Regular,
    EncodeSansSemiCondensed_500Medium,
    EncodeSansSemiCondensed_600SemiBold,
    EncodeSansSemiCondensed_700Bold,
    ...MaterialCommunityIcons.font,
  });
  // Espera al tema elegido: si no, abriría un instante con otros colores
  const [hasTheme, setHasTheme] = useState(false);
  useEffect(() => void appearanceReady.then(() => setHasTheme(true)), []);
  // Si una letra no carga, la app abre igual con la del teléfono
  const isReady = hasTheme && (loaded || error !== null);

  useEffect(() => {
    if (isReady) void SplashScreen.hideAsync();
  }, [isReady]);

  useEffect(() => void refreshPlace(), []);
  useEffect(startAccount, []);
  useEffect(() => (isReady ? startAlerts() : undefined), [isReady]);
  useEffect(() => {
    setOnRecovery(() => router.replace('/clave'));
  }, []);

  // Al volver a la app, los precios que quedaron viejos se piden de nuevo
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') void refreshPlace();
    });
    return () => subscription.remove();
  }, []);

  const theme = useChosenTheme();
  const { bg } = theme.colors;
  useEffect(() => void SystemUI.setBackgroundColorAsync(bg), [bg]);

  if (!isReady) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <StatusBar style={theme.isDark ? 'light' : 'dark'} />
        <View style={{ flex: 1, backgroundColor: bg }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: bg },
            }}
          >
            <Stack.Screen
              name="escanear"
              options={{ animation: 'fade_from_bottom' }}
            />
            <Stack.Screen
              name="buscar"
              options={{ animation: 'fade', animationDuration: 160 }}
            />
          </Stack>
          <Entrance />
        </View>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

// La animación de entrada es para quien abre la app. Quien llega por un enlace
// a un producto quiere ver el producto.
function Entrance() {
  const isCalm = useReducedMotion();
  const path = usePathname();
  const [hasSplash] = useState(path === '/' && !isCalm);
  useEffect(() => {
    if (!hasSplash) setEntranceDone();
  }, [hasSplash]);
  return hasSplash ? <Splash onDone={setEntranceDone} /> : null;
}
