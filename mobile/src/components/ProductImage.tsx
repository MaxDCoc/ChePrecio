import { Image } from 'expo-image';
import { PixelRatio, StyleSheet, View } from 'react-native';
import { thumbnail } from '@/lib/image';
import { colors } from '@/theme';
import { Icon } from './Icon';

interface Props {
  url: string | null;
  size?: number;
}

export function ProductImage({ url, size = 56 }: Props) {
  const box = { width: size, height: size };
  if (!url) {
    return (
      <View style={[styles.box, styles.empty, box]}>
        <Icon name="basket-outline" size={size * 0.45} color="inkSoft" />
      </View>
    );
  }
  const pixels = Math.min(600, Math.ceil(size * PixelRatio.get()));
  return (
    <Image
      source={thumbnail(url, pixels)}
      recyclingKey={url}
      style={[styles.box, box]}
      contentFit="contain"
      transition={120}
      // El nombre del producto está siempre al lado
      alt=""
    />
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 6, backgroundColor: colors.paper },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.shelf,
  },
});
