import type { ReactNode, Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { fonts, radius, space, themed, TOUCH, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';

interface Props extends TextInputProps {
  ref?: Ref<TextInput>;
  label: string;
  icon: IconName;
  onClear?: () => void;
  // En el encabezado, con los colores de la camiseta
  isHead?: boolean;
  children?: ReactNode;
}

export function Field({
  label,
  icon,
  onClear,
  isHead,
  children,
  ...input
}: Props) {
  const colors = useColors();
  const styles = useStyles();
  const soft = isHead ? 'fieldSoft' : 'soft';
  return (
    <View style={[styles.field, isHead && styles.head]}>
      <Icon name={icon} size={23} color={soft} />
      <TextInput
        placeholder={label}
        placeholderTextColor={colors[soft]}
        accessibilityLabel={label}
        autoCorrect={false}
        autoCapitalize="none"
        maxFontSizeMultiplier={1.4}
        selectionColor={colors.sun}
        {...input}
        style={[styles.input, isHead && { color: colors.fieldInk }]}
      />
      {input.value !== '' && onClear && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Borrar lo escrito"
          style={base.clear}
          onPress={onClear}
        >
          <Icon name="close-circle" size={20} color={soft} />
        </Pressable>
      )}
      {children}
    </View>
  );
}

const base = StyleSheet.create({
  clear: {
    width: TOUCH - 4,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const useStyles = themed((colors) => ({
  field: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    borderRadius: radius.m + 2,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.card,
  },
  head: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.fieldLine,
    backgroundColor: colors.field,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: space.s + 2,
    fontFamily: fonts.textMedium,
    fontSize: 17,
    color: colors.ink,
    // El foco se ve en el cursor: en la web sobra el recuadro
    outlineStyle: 'none' as never,
  },
}));
