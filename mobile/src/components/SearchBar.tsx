import { router } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fonts, space, TOUCH } from '@/theme';
import { Icon } from './Icon';
import { Rail } from './Rail';

interface Props {
  value: string;
  onChange: (text: string) => void;
}

export function SearchBar({ value, onChange }: Props) {
  return (
    <Rail>
      <View style={styles.field}>
        <Icon name="magnify" color="inkSoft" />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Buscá un producto"
          placeholderTextColor={colors.inkSoft}
          accessibilityLabel="Buscá un producto"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={80}
          maxFontSizeMultiplier={1.4}
          selectionColor={colors.good}
          style={styles.input}
        />
        {value !== '' && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Borrar la búsqueda"
            style={styles.clear}
            onPress={() => onChange('')}
          >
            <Icon name="close-circle" size={20} color="inkSoft" />
          </Pressable>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Leer un código de barras"
        style={({ pressed }) => [styles.scan, pressed && styles.pressed]}
        onPress={() => router.push('/escanear')}
      >
        <Icon name="barcode-scan" size={26} />
      </Pressable>
    </Rail>
  );
}

const styles = StyleSheet.create({
  field: {
    flex: 1,
    minHeight: TOUCH + 4,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.m,
    borderRadius: 8,
    backgroundColor: colors.paper,
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    paddingHorizontal: space.s,
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.ink,
    // El foco se ve en el cursor: en la web sobra el recuadro
    outlineStyle: 'none' as never,
  },
  clear: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scan: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.tag,
  },
  pressed: { opacity: 0.7 },
});
