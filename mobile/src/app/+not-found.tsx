import { router } from 'expo-router';
import { Message } from '@/components/Message';

export default function NotFoundScreen() {
  return (
    <Message
      icon="map-marker-question-outline"
      title="Esta pantalla no existe"
      action={{ label: 'Ir al inicio', onPress: () => router.replace('/') }}
    />
  );
}
