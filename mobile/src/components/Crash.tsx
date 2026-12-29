import { type ErrorBoundaryProps, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { reportError } from '@/lib/reportError';
import { useColors } from '@/theme';
import { Message } from './Message';

// Lo que se ve si una pantalla se rompe, en vez de quedar en blanco
export function Crash({ error, retry }: ErrorBoundaryProps) {
  const colors = useColors();
  const path = usePathname();
  useEffect(() => reportError(error, path), [error, path]);
  return (
    <View style={[styles.page, { backgroundColor: colors.bg }]}>
      <Message
        icon="alert-circle-outline"
        title="Algo se rompió"
        detail="Ya nos llegó el aviso. Lo que tenías guardado sigue estando."
        action={{ label: 'Probar de nuevo', onPress: () => void retry() }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: 'center' },
});
