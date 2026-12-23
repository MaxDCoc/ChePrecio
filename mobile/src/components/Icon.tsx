import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { colors } from '@/theme';

interface Props {
  name: ComponentProps<typeof MaterialCommunityIcons>['name'];
  size?: number;
  color?: keyof typeof colors;
}

// Siempre acompañan a un texto o a un botón con nombre: no se leen en voz alta
export function Icon({ name, size = 22, color = 'ink' }: Props) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}
