import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// En la web no hay vibración, y si el teléfono no puede, no importa
const onPhone = (run: () => Promise<void>) => () => {
  if (Platform.OS !== 'web') void run().catch(() => {});
};

export const tick = onPhone(() => Haptics.selectionAsync());
export const stamp = onPhone(() =>
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
);
export const success = onPhone(() =>
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
);
