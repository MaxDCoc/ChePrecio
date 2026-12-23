import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { colors, space, TOUCH } from '@/theme';
import { Text } from './Text';

interface Props<T> {
  label: string;
  options: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
}

// Opciones de las que se elige una
export function Chips<T extends string | number>({
  label,
  options,
  selected,
  onSelect,
}: Props<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.scroll}
      contentContainerStyle={styles.chips}
    >
      {options.map((option) => {
        const isSelected = option.id === selected;
        return (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            aria-checked={isSelected}
            // El dibujo es más bajo que la zona que se puede tocar
            style={styles.touch}
            onPress={() => {
              if (isSelected) return;
              tick();
              onSelect(option.id);
            }}
          >
            <View style={[styles.chip, isSelected && styles.selected]}>
              <Text
                variant="small"
                color={isSelected ? 'paper' : 'ink'}
                style={styles.label}
              >
                {option.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  chips: { paddingHorizontal: space.l, gap: space.s },
  touch: { minHeight: TOUCH, justifyContent: 'center' },
  chip: {
    minHeight: 36,
    paddingHorizontal: space.m,
    borderRadius: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
  },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
  label: { fontFamily: 'Asap_500Medium' },
});
