import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { type Colors, useColors } from '@/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

interface Props {
  name: IconName;
  size?: number;
  color?: keyof Colors;
}

// Siempre acompañan a un texto o a un botón con nombre: no se leen en voz alta
export function Icon({ name, size = 22, color = 'ink' }: Props) {
  const colors = useColors();
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no"
      aria-hidden
    />
  );
}
