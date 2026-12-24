import { View } from 'react-native';
import { tick } from '@/lib/haptics';
import { themed, TOUCH } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props {
  label: string;
  isOn: boolean;
  onPress: () => void;
  icon?: IconName;
  // Abre un panel en vez de prenderse y apagarse
  opens?: boolean;
}

// Una pastilla que se prende, o que abre opciones
export function Toggle({ label, isOn, onPress, icon, opens }: Props) {
  const styles = useStyles();
  const color = isOn ? 'bg' : 'ink';
  return (
    <Press
      accessibilityRole={opens ? 'button' : 'switch'}
      accessibilityLabel={label}
      aria-checked={opens ? undefined : isOn}
      style={styles.touch}
      onPress={() => {
        tick();
        onPress();
      }}
    >
      <View style={[styles.chip, isOn && styles.on]}>
        {icon && <Icon name={icon} size={18} color={color} />}
        <Text variant="small" color={color} numberOfLines={1}>
          {label}
        </Text>
        {opens && <Icon name="chevron-down" size={18} color={color} />}
      </View>
    </Press>
  );
}

const useStyles = themed((colors) => ({
  touch: { minHeight: TOUCH, justifyContent: 'center' },
  chip: {
    minHeight: 38,
    maxWidth: 230,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  on: { backgroundColor: colors.ink, borderColor: colors.ink },
}));
