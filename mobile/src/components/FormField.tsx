import { type Ref, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { fonts, radius, space, themed, TOUCH, useColors } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

interface Props extends TextInputProps {
  ref?: Ref<TextInput>;
  label: string;
  hint?: string;
  error?: string | null;
  isPassword?: boolean;
}

// Un campo de formulario, con su nombre siempre a la vista
export function FormField({ label, hint, error, isPassword, ...input }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const [isHidden, setIsHidden] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  const help = error ?? hint;
  return (
    <View style={base.group}>
      <Text variant="strong">{label}</Text>
      <View
        style={[
          styles.box,
          isFocused && styles.focused,
          error != null && styles.wrong,
        ]}
      >
        <TextInput
          accessibilityLabel={help ? `${label}. ${help}` : label}
          aria-invalid={error != null}
          placeholderTextColor={colors.soft}
          selectionColor={colors.sun}
          maxFontSizeMultiplier={1.4}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={isPassword && isHidden}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...input}
          style={styles.input}
        />
        {isPassword && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              isHidden ? 'Mostrar la contraseña' : 'Ocultar la contraseña'
            }
            style={base.eye}
            onPress={() => setIsHidden(!isHidden)}
          >
            <Icon
              name={isHidden ? 'eye-outline' : 'eye-off-outline'}
              color="soft"
            />
          </Pressable>
        )}
      </View>
      {help && (
        <Text
          variant="small"
          color={error ? 'bad' : 'soft'}
          accessibilityLiveRegion={error ? 'polite' : 'none'}
        >
          {help}
        </Text>
      )}
    </View>
  );
}

const base = StyleSheet.create({
  group: { gap: 6 },
  eye: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const useStyles = themed((colors) => ({
  box: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.m + 2,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  focused: { borderColor: colors.ink },
  wrong: { borderColor: colors.bad },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: space.l,
    fontFamily: fonts.textMedium,
    fontSize: 17,
    color: colors.ink,
    outlineStyle: 'none' as never,
  },
}));
