import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { space, TOUCH, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props {
  title: string;
  detail?: string;
  icon?: IconName;
  // En vez del ícono
  picture?: ReactNode;
  // Lo que va a la derecha, en vez de la flecha
  end?: ReactNode;
  isFirst?: boolean;
  // Se prende y se apaga, en vez de llevar a otra pantalla
  isOn?: boolean;
  onPress: () => void;
}

// Un renglón que lleva a otra pantalla
export function MenuRow({
  title,
  detail,
  icon,
  picture,
  end,
  isFirst,
  isOn,
  onPress,
}: Props) {
  const colors = useColors();
  return (
    <Press
      accessibilityRole={isOn === undefined ? 'link' : 'switch'}
      aria-checked={isOn}
      depth={0.985}
      style={[
        styles.row,
        !isFirst && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}
      onPress={onPress}
    >
      {picture ?? (icon && <Icon name={icon} size={25} />)}
      <View style={styles.text}>
        <Text variant="strong">{title}</Text>
        {detail && <Text variant="small">{detail}</Text>}
      </View>
      {end ?? <Icon name="chevron-right" color="soft" />}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TOUCH + 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m + 2,
    paddingVertical: space.m,
  },
  text: { flex: 1, gap: 1 },
});
