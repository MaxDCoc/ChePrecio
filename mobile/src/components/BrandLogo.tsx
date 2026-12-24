import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { brandColor } from '@/lib/brands';
import { findLogo } from '@/lib/logos';
import { fonts, useColors } from '@/theme';
import { Text } from './Text';

interface Props {
  name: string;
  size?: number;
}

// El logo de un banco o un local. El que no tenemos lleva su inicial, con el
// color de la marca. El nombre va siempre escrito al lado: no se lee dos veces.
export const BrandLogo = memo(function BrandLogo({ name, size = 40 }: Props) {
  const colors = useColors();
  const logo = findLogo(name);
  return (
    <View
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.logo,
        {
          width: size,
          height: size,
          borderRadius: size * 0.26,
          borderColor: colors.line,
          backgroundColor: logo ? '#FFFFFF' : brandColor(name),
        },
      ]}
    >
      {logo ? (
        <Image
          source={logo}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          alt=""
        />
      ) : (
        <Text
          maxFontSizeMultiplier={1}
          style={[styles.initial, { fontSize: size * 0.5, lineHeight: size }]}
        >
          {name.replace(/^(banco|la|el|supermercados?) /i, '').charAt(0)}
        </Text>
      )}
    </View>
  );
});

// Varios juntos: los primeros, y cuántos más hay
export function LogoRow({
  names,
  size = 28,
  max = 5,
}: {
  names: string[];
  size?: number;
  max?: number;
}) {
  const shown = names.length > max ? names.slice(0, max - 1) : names;
  const more = names.length - shown.length;
  return (
    <View style={styles.row} accessible accessibilityLabel={names.join(', ')}>
      {shown.map((name) => (
        <BrandLogo key={name} name={name} size={size} />
      ))}
      {more > 0 && (
        <Text variant="small" color="ink" style={styles.more}>
          + {more}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  logo: {
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { color: '#FFFFFF', fontFamily: fonts.title },
  row: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  more: { fontFamily: fonts.textSemi, marginLeft: 2 },
});
