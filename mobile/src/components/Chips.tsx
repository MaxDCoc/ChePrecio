import { type ReactNode, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { space, themed, TOUCH, useIsWide } from '@/theme';
import { Press } from './Press';
import { Text } from './Text';

interface Props<T> {
  label: string;
  options: { id: T; label: string; picture?: ReactNode }[];
  selected: T;
  onSelect: (id: T) => void;
  // El espacio a los costados de la fila
  inset?: number;
}

// Opciones de las que se elige una
export function Chips<T extends string | number>({
  label,
  options,
  selected,
  onSelect,
  inset = space.l,
}: Props<T>) {
  const styles = useStyles();
  const isWide = useIsWide();
  const row = useRef<ScrollView>(null);
  // Si la elegida no entra en la pantalla, al abrir se la trae a la vista
  const hasShown = useRef(false);
  const chips = options.map((option) => {
    const isSelected = option.id === selected;
    return (
      <Press
        key={option.id}
        accessibilityRole="radio"
        aria-checked={isSelected}
        // El dibujo es más bajo que la zona que se puede tocar
        style={base.touch}
        onLayout={({ nativeEvent: { layout } }) => {
          if (!isSelected || hasShown.current) return;
          hasShown.current = true;
          row.current?.scrollTo({ x: layout.x - inset * 3, animated: false });
        }}
        onPress={() => {
          if (isSelected) return;
          tick();
          onSelect(option.id);
        }}
      >
        <View
          style={[
            styles.chip,
            option.picture !== undefined && base.withPicture,
            isSelected && styles.selected,
          ]}
        >
          {option.picture}
          <Text variant="small" color={isSelected ? 'bg' : 'ink'}>
            {option.label}
          </Text>
        </View>
      </Press>
    );
  });
  const group = {
    accessibilityRole: 'radiogroup',
    accessibilityLabel: label,
  } as const;

  if (isWide) {
    return (
      <View
        {...group}
        style={[base.chips, base.wrap, { paddingHorizontal: inset }]}
      >
        {chips}
      </View>
    );
  }
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={base.scroll}
      contentContainerStyle={[base.chips, { paddingHorizontal: inset }]}
      {...group}
    >
      {chips}
    </ScrollView>
  );
}

const base = StyleSheet.create({
  scroll: { flexGrow: 0 },
  chips: { flexDirection: 'row', gap: space.s },
  // La zona para tocar ya separa un renglón del otro
  wrap: { flexWrap: 'wrap', rowGap: 2 },
  touch: { minHeight: TOUCH, justifyContent: 'center' },
  withPicture: { paddingLeft: 5 },
});

const useStyles = themed((colors) => ({
  chip: {
    minHeight: 38,
    paddingHorizontal: space.m + 2,
    borderRadius: 19,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  selected: { backgroundColor: colors.ink, borderColor: colors.ink },
}));
