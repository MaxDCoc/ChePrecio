import { type Href, router, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAlerts } from '@/hooks/useAlerts';
import { useBasketCount } from '@/hooks/useBasket';
import { usePlace } from '@/hooks/usePlace';
import {
  fonts,
  MAX_WIDE,
  radius,
  space,
  themed,
  TOUCH,
  useIsWide,
  useTheme,
} from '@/theme';
import { Backdrop } from './Backdrop';
import { HeaderButton } from './HeaderButton';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Press } from './Press';
import { Text } from './Text';

const LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/ofertas', label: 'Ofertas' },
  { href: '/categorias', label: 'Para rato' },
  { href: '/favoritos', label: 'Favoritos' },
  { href: '/perfil', label: 'Mi perfil' },
] as const;

// Logo, avisos y lista. Va arriba del inicio, y en la compu, de todo.
export function HeadBar() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  const isWide = useIsWide();
  const path = usePathname();
  const { unseen } = useAlerts();
  const count = useBasketCount();
  return (
    <View
      style={[
        styles.head,
        { paddingTop: top + (isWide ? 20 : 16) },
        isWide && styles.wide,
      ]}
    >
      <View style={styles.top}>
        <Press
          accessibilityRole="link"
          accessibilityLabel="ChePrecio, ir al inicio"
          onPress={() => router.navigate('/')}
        >
          <Logo size={isWide ? 32 : 26} />
        </Press>
        {isWide && (
          <View style={styles.wideFields}>
            <SearchButton />
          </View>
        )}
        <View style={styles.actions}>
          <HeaderButton
            icon="bell-outline"
            label="Avisos de precio"
            count={unseen}
            color="onHead"
            onPress={() => router.navigate('/avisos')}
          />
          <HeaderButton
            icon="cart-outline"
            label="Tu lista"
            count={count}
            color="onHead"
            onPress={() => router.navigate('/lista')}
          />
        </View>
      </View>
      {isWide ? (
        <View style={styles.bottom}>
          <PlaceButton />
          <View style={styles.links} role="navigation">
            {LINKS.map(({ href, label }) => {
              const isCurrent = path === href;
              return (
                <Press
                  key={href}
                  accessibilityRole="link"
                  aria-current={isCurrent ? 'page' : undefined}
                  style={styles.link}
                  onPress={() => router.navigate(href as Href)}
                >
                  <Text
                    color="onHead"
                    style={{
                      fontFamily: isCurrent ? fonts.textBold : fonts.textMedium,
                      borderBottomWidth: 3,
                      borderBottomColor: isCurrent ? colors.sun : 'transparent',
                    }}
                  >
                    {label}
                  </Text>
                </Press>
              );
            })}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.search}>
            <SearchButton />
          </View>
          <PlaceButton />
        </>
      )}
    </View>
  );
}

// En la compu, el mismo encabezado en todas las pantallas
export function SiteHeader() {
  return (
    <View role="banner">
      <Backdrop />
      <HeadBar />
      <View style={{ height: 22 }} />
    </View>
  );
}

function SearchButton() {
  const styles = useStyles();
  return (
    <Press
      accessibilityRole="search"
      accessibilityLabel="Buscá un producto o una marca"
      depth={0.985}
      style={styles.field}
      onPress={() => router.navigate('/buscar')}
    >
      <Icon name="magnify" size={24} color="fieldInk" />
      <Text color="fieldSoft" numberOfLines={1} style={{ flex: 1 }}>
        Buscá un producto o una marca
      </Text>
    </Press>
  );
}

// Dónde se está buscando. Tocarlo abre la pantalla para cambiarlo.
function PlaceButton() {
  const styles = useStyles();
  const { collar } = useTheme();
  const { point, km } = usePlace();
  // Sobre una tela con dibujo, el texto necesita su propio fondo
  const color = collar ? 'fieldInk' : 'onHead';
  return (
    <Press
      accessibilityHint="Cambia dónde se buscan sucursales"
      style={[styles.place, collar !== null && styles.placeOnFabric]}
      onPress={() => router.navigate('/ubicacion')}
    >
      <Icon name="map-marker-outline" size={20} color={color} />
      <Text
        variant="small"
        color={color}
        numberOfLines={1}
        style={{ flexShrink: 1, fontSize: 15 }}
      >
        {point ? (
          <>
            {point.isCurrent ? 'Cerca de ' : 'Precios cerca de '}
            <Text
              color={color}
              style={{ fontFamily: fonts.textBold, fontSize: 15 }}
            >
              {point.label}
            </Text>
            {`, hasta ${km} km`}
          </>
        ) : (
          <Text
            color={color}
            style={{ fontFamily: fonts.textBold, fontSize: 15 }}
          >
            Elegí dónde comprás
          </Text>
        )}
      </Text>
      <Icon name="chevron-down" size={20} color={color} />
    </Press>
  );
}

const useStyles = themed((colors) => ({
  head: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: space.l,
    alignItems: 'flex-start',
  },
  wide: { maxWidth: MAX_WIDE + space.l * 2, paddingHorizontal: space.l },
  top: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.xl,
  },
  wideFields: { flex: 1, maxWidth: 620 },
  actions: { flexDirection: 'row', marginRight: -space.s },
  bottom: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: space.s,
  },
  links: { flexDirection: 'row', gap: space.xl },
  link: { minHeight: 44, justifyContent: 'center' },
  search: { alignSelf: 'stretch', marginTop: 10 },
  field: {
    alignSelf: 'stretch',
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.m + 2,
    borderWidth: 1.5,
    borderColor: colors.fieldLine,
    backgroundColor: colors.field,
  },
  place: {
    maxWidth: '100%',
    minHeight: TOUCH - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  placeOnFabric: {
    marginTop: 10,
    paddingHorizontal: space.m,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.fieldLine,
    backgroundColor: colors.field,
  },
}));
