import { type Href, router } from 'expo-router';
import type { IconName } from './Icon';
import { Message } from './Message';

// Lo poco que necesita una cuenta: por qué, y vuelve acá después
export function NeedsAccount({
  icon,
  title,
  detail,
  back,
}: {
  icon: IconName;
  title: string;
  detail: string;
  back: Href;
}) {
  return (
    <Message
      icon={icon}
      title={title}
      detail={detail}
      action={{
        label: 'Crear mi cuenta o ingresar',
        onPress: () =>
          router.push({
            pathname: '/ingresar',
            params: { volver: String(back) },
          }),
      }}
    />
  );
}
