import { Asap_400Regular } from '@expo-google-fonts/asap/400Regular';
import { Asap_500Medium } from '@expo-google-fonts/asap/500Medium';
import { Asap_700Bold } from '@expo-google-fonts/asap/700Bold';
import { SairaCondensed_600SemiBold } from '@expo-google-fonts/saira-condensed/600SemiBold';
import { SairaCondensed_800ExtraBold } from '@expo-google-fonts/saira-condensed/800ExtraBold';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { focusManager, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { queryClient } from '@/api/queries';
import { refreshPlace } from '@/hooks/usePlace';
import { colors, fonts } from '@/theme';

// Si se entra por un enlace a un producto, atrás queda el inicio
export const unstable_settings = { initialRouteName: 'index' };

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Asap_400Regular,
    Asap_500Medium,
    Asap_700Bold,
    SairaCondensed_600SemiBold,
    SairaCondensed_800ExtraBold,
    ...MaterialCommunityIcons.font,
  });
  // Si una letra no carga, la app abre igual con la del teléfono
  const isReady = loaded || error !== null;

  useEffect(() => {
    if (isReady) void SplashScreen.hideAsync();
  }, [isReady]);

  useEffect(() => void refreshPlace(), []);

  // Al volver a la app, los precios que quedaron viejos se piden de nuevo
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') void refreshPlace();
    });
    return () => subscription.remove();
  }, []);

  if (!isReady) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          title: '',
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.textBold },
          headerStyle: { backgroundColor: colors.shelf },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.shelf },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen
          name="escanear"
          options={{ headerShown: false, animation: 'fade_from_bottom' }}
        />
        <Stack.Screen
          name="ubicacion"
          options={{ title: 'Dónde estás', presentation: 'modal' }}
        />
      </Stack>
    </QueryClientProvider>
  );
}
