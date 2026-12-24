import { type PressableProps, StyleSheet } from 'react-native';
import { radius, space, themed, TOUCH } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  icon?: IconName;
  kind?: 'primary' | 'quiet' | 'danger';
}

const COLORS = { primary: 'onSun', quiet: 'ink', danger: 'card' } as const;

export function Button({ label, icon, kind = 'primary', ...props }: Props) {
  const styles = useStyles();
  const color = COLORS[kind];
  return (
    <Press
      style={[styles.button, styles[kind], props.disabled && styles.disabled]}
      {...props}
    >
      {icon && <Icon name={icon} size={21} color={color} />}
      <Text variant="strong" color={color} style={base.label}>
        {label}
      </Text>
    </Press>
  );
}

const base = StyleSheet.create({ label: { textAlign: 'center' } });

const useStyles = themed((colors) => ({
  button: {
    minHeight: TOUCH + 2,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
    borderRadius: radius.m + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
  },
  primary: { backgroundColor: colors.sun },
  danger: { backgroundColor: colors.bad },
  quiet: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  disabled: { opacity: 0.5 },
}));
