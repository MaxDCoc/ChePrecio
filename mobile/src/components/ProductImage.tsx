import { Image } from 'expo-image';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { thumbnail } from '@/lib/image';
import { radius, themed, useTheme } from '@/theme';
import { Icon } from './Icon';

interface Props {
  url: string | null;
  size?: number;
  // Las tarjetas blancas ya hacen de fondo
  hasPlate?: boolean;
}

export function ProductImage({ url, size = 56, hasPlate = true }: Props) {
  const styles = useStyles();
  const { isDark } = useTheme();
  const box = [
    styles.box,
    (hasPlate || isDark) && styles.plate,
    { width: size, height: size },
  ];
  if (!url) {
    return (
      <View style={[box, styles.empty]}>
        <Icon name="basket-outline" size={size * 0.45} color="soft" />
      </View>
    );
  }
  const pixels = Math.min(600, Math.ceil(size * PixelRatio.get()));
  return (
    <View style={box}>
      <Image
        source={thumbnail(url, pixels)}
        recyclingKey={url}
        style={base.photo}
        contentFit="contain"
        transition={120}
        // El nombre del producto está siempre al lado
        alt=""
      />
    </View>
  );
}

const base = StyleSheet.create({ photo: { flex: 1 } });

const useStyles = themed((colors) => ({
  box: { borderRadius: radius.s, overflow: 'hidden' },
  plate: { backgroundColor: colors.plate, padding: 4 },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.line,
  },
}));
