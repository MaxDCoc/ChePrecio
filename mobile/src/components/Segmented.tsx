import { StyleSheet, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { fonts, radius, themed, TOUCH } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props<T> {
  label: string;
  options: { id: T; label: string; icon?: IconName }[];
  selected: T;
  onSelect: (id: T) => void;
}

// Dos o tres opciones que entran todas a la vista
export function Segmented<T extends string>({
  label,
  options,
  selected,
  onSelect,
}: Props<T>) {
  const styles = useStyles();
  return (
    <View
      style={styles.group}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((option) => {
        const isSelected = option.id === selected;
        const color = isSelected ? 'bg' : 'ink';
        return (
          <Press
            key={option.id}
            accessibilityRole="radio"
            aria-checked={isSelected}
            style={[base.option, isSelected && styles.selected]}
            onPress={() => {
              if (isSelected) return;
              tick();
              onSelect(option.id);
            }}
          >
            {option.icon && <Icon name={option.icon} size={20} color={color} />}
            <Text
              variant="small"
              color={color}
              numberOfLines={1}
              style={base.label}
            >
              {option.label}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

const base = StyleSheet.create({
  option: {
    flex: 1,
    minHeight: TOUCH - 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.m - 2,
  },
  label: { fontFamily: fonts.textSemi, fontSize: 15 },
});

const useStyles = themed((colors) => ({
  group: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.m + 2,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.ink },
}));
