import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import type { Ref } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tick } from '@/lib/haptics';
import { fonts, radius, themed } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

export const TABS = [
  { name: 'inicio', href: '/', label: 'Inicio', icon: 'home' },
  { name: 'ofertas', href: '/ofertas', label: 'Ofertas', icon: 'tag' },
  { name: 'favoritos', href: '/favoritos', label: 'Favoritos', icon: 'heart' },
  { name: 'perfil', href: '/perfil', label: 'Mi perfil', icon: 'account' },
] as const;

// El menú de abajo, con escanear en el medio y a mano del pulgar
export function TabBar() {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const [home, deals, favorites, profile] = TABS;
  return (
    <View
      role="navigation"
      style={[styles.bar, { paddingBottom: Math.max(bottom, 10) }]}
    >
      <Tab {...home} />
      <Tab {...deals} />
      <Press
        accessibilityLabel="Escanear un código de barras"
        depth={0.94}
        style={base.tab}
        onPress={() => {
          tick();
          router.push('/escanear');
        }}
      >
        <View style={styles.scan}>
          <Icon name="barcode-scan" size={29} color="onSun" />
        </View>
        <Text color="navOn" style={base.label} maxFontSizeMultiplier={1.15}>
          Escanear
        </Text>
      </Press>
      <Tab {...favorites} />
      <Tab {...profile} />
    </View>
  );
}

const Tab = ({ name, label, icon }: (typeof TABS)[number]) => (
  <TabTrigger name={name} asChild>
    <TabButton label={label} icon={icon} />
  </TabTrigger>
);

function TabButton({
  label,
  icon,
  isFocused,
  ref,
  ...props
}: TabTriggerSlotProps & {
  label: string;
  icon: string;
  ref?: Ref<View>;
}) {
  const color = isFocused ? 'navOn' : 'navSoft';
  return (
    <Pressable
      ref={ref}
      {...props}
      accessibilityRole="tab"
      aria-selected={isFocused}
      style={base.tab}
    >
      <Icon
        name={(isFocused ? icon : `${icon}-outline`) as IconName}
        size={26}
        color={color}
      />
      <Text
        color={color}
        maxFontSizeMultiplier={1.15}
        numberOfLines={1}
        style={[base.label, isFocused && { fontFamily: fonts.textBold }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const base = StyleSheet.create({
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  label: { fontSize: 12, lineHeight: 16 },
});

const useStyles = themed((colors) => ({
  bar: {
    flexDirection: 'row',
    paddingTop: 6,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.nav,
  },
  scan: {
    width: 68,
    height: 68,
    marginTop: -34,
    marginBottom: -3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.l + 3,
    borderWidth: 5,
    borderColor: colors.nav,
    backgroundColor: colors.sun,
  },
}));
