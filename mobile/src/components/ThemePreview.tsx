import { StyleSheet, View } from 'react-native';
import type { Deal } from '@/api/types';
import { space, type Theme, ThemeProvider, useColors } from '@/theme';
import { HEAD_POINT } from '@/theme/Fabric';
import { Backdrop } from './Backdrop';
import { DealCard } from './DealCard';
import { Doors } from './Doors';
import { Icon, type IconName } from './Icon';
import { Logo } from './Logo';
import { Text } from './Text';

// La app de verdad, en chiquito: se dibuja a tamaño real y se achica
const WIDTH = 360;
const HEIGHT = 742;
const HEAD = 128;

const TABS: IconName[] = [
  'home',
  'tag-outline',
  'barcode-scan',
  'heart-outline',
  'account-outline',
];

export function ThemePreview({
  theme,
  deal,
  height,
}: {
  theme: Theme;
  deal?: Deal;
  height: number;
}) {
  const scale = height / HEIGHT;
  return (
    <View
      style={[
        styles.window,
        { width: WIDTH * scale, height, borderRadius: 44 * scale },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Así se ve la app con ${theme.name}`}
      pointerEvents="none"
    >
      <ThemeProvider theme={theme}>
        <View style={[styles.screen, { transform: [{ scale }] }]}>
          <Content deal={deal} point={HEAD_POINT[theme.key] ?? 0} />
        </View>
      </ThemeProvider>
    </View>
  );
}

function Content({ deal, point }: { deal?: Deal; point: number }) {
  const colors = useColors();
  return (
    <View
      style={[styles.fill, { backgroundColor: colors.bg }]}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <View>
        <Backdrop head={HEAD} />
        <View style={styles.head}>
          <Logo size={26} />
          <View
            style={[
              styles.field,
              {
                backgroundColor: colors.field,
                borderColor: colors.fieldLine,
              },
            ]}
          >
            <Icon name="magnify" size={24} color="fieldInk" />
            <Text color="fieldSoft">Buscá un producto o una marca</Text>
          </View>
        </View>
        <View style={{ paddingTop: point }}>
          <Text variant="heading" color="onBrand" style={styles.title}>
            Lo que más bajó hoy
          </Text>
          <View style={styles.deal}>
            {deal ? (
              <DealCard deal={deal} />
            ) : (
              <View style={[styles.empty, { backgroundColor: colors.card }]} />
            )}
          </View>
        </View>
      </View>
      <Doors example={deal} isVisible isStill />
      <View
        style={[
          styles.nav,
          { backgroundColor: colors.nav, borderTopColor: colors.line },
        ]}
      >
        {TABS.map((icon, i) => (
          <View
            key={icon}
            style={i === 2 && [styles.scan, { backgroundColor: colors.sun }]}
          >
            <Icon
              name={icon}
              size={27}
              color={i === 2 ? 'onSun' : i === 0 ? 'navOn' : 'navSoft'}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
  screen: { width: WIDTH, height: HEIGHT, transformOrigin: 'top left' },
  fill: { flex: 1, overflow: 'hidden' },
  head: { height: HEAD, paddingHorizontal: space.l, paddingTop: 18, gap: 12 },
  field: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  title: { paddingHorizontal: space.l, paddingTop: 10, paddingBottom: 10 },
  deal: { width: 284, marginLeft: space.l, marginBottom: 30 },
  empty: { height: 326, borderRadius: 24 },
  nav: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 62,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: 1,
  },
  scan: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
