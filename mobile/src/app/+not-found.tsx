import { router } from 'expo-router';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';

export default function NotFoundScreen() {
  return (
    <Page>
      <Message
        icon="map-marker-question-outline"
        title="Esta pantalla no existe"
        action={{ label: 'Ir al inicio', onPress: () => router.replace('/') }}
      />
    </Page>
  );
}
