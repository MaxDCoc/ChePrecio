import { StyleSheet, View } from 'react-native';
import { ApiError } from '@/api/client';
import { space } from '@/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface Props {
  icon: IconName;
  title: string;
  detail?: string;
  action?: { label: string; onPress: () => void };
}

// Pantallas vacías y errores: qué pasó y qué se puede hacer
export function Message({ icon, title, detail, action }: Props) {
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Icon name={icon} size={42} color="soft" />
      <Text variant="heading" style={styles.text}>
        {title}
      </Text>
      {detail && (
        <Text color="soft" style={styles.text}>
          {detail}
        </Text>
      )}
      {action && (
        <View style={styles.action}>
          <Button label={action.label} onPress={action.onPress} />
        </View>
      )}
    </View>
  );
}

export function ErrorMessage({
  error,
  onRetry,
}: {
  error: Error;
  onRetry: () => void;
}) {
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <Message
      icon={notFound ? 'magnify-close' : 'wifi-off'}
      title={error.message}
      action={
        notFound ? undefined : { label: 'Probar de nuevo', onPress: onRetry }
      }
    />
  );
}

const styles = StyleSheet.create({
  message: {
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.xl,
    paddingVertical: space.xxl,
  },
  text: { textAlign: 'center', maxWidth: 380 },
  action: { marginTop: space.s },
});
