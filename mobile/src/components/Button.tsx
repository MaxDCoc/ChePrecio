import { Pressable, StyleSheet, type PressableProps } from 'react-native';
import { colors, space, TOUCH } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

interface Props extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  icon?: React.ComponentProps<typeof Icon>['name'];
  kind?: 'primary' | 'quiet';
}

export function Button({ label, icon, kind = 'primary', ...props }: Props) {
  const color = kind === 'primary' ? 'paper' : 'ink';
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        kind === 'primary' ? styles.primary : styles.quiet,
        (pressed || props.disabled) && styles.dim,
      ]}
      {...props}
    >
      {icon && <Icon name={icon} size={20} color={color} />}
      <Text variant="strong" color={color}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH,
    paddingHorizontal: space.l,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
  },
  primary: { backgroundColor: colors.ink },
  quiet: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dim: { opacity: 0.6 },
});
