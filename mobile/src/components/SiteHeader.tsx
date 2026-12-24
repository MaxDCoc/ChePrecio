import { type Href, router, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAccount } from '@/account';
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
import { Field } from './Field';
import { HeaderButton } from './HeaderButton';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { Press } from './Press';
import { openAdvanced } from './QuickResults';
import { Text } from './Text';

const LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/ofertas', label: 'Ofertas' },
  { href: '/categorias', label: 'Para rato' },
  { href: '/favoritos', label: 'Favoritos' },
  { href: '/perfil', label: 'Mi perfil' },
] as const;

// Lo que se escribe en el buscador del encabezado
export interface HeadSearch {
  text: string;
  onText: (text: string) => void;
}

// Con una letra todavía no se busca
export const isSearching = (text: string) => text.trim().length >= 2;

// Logo, buscador, avisos y lista. Va arriba del inicio, y en la compu, de todo.
export function HeadBar({ search }: { search: HeadSearch }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  const isWide = useIsWide();
  const path = usePathname();
  const { unseen } = useAlerts();
  const count = useBasketCount();
  const account = useAccount();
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
          onPress={() => {
            search.onText('');
            router.navigate('/');
          }}
        >
          <Logo size={isWide ? 32 : 26} />
        </Press>
        {isWide && (
          <View style={styles.wideFields}>
            <SearchField {...search} />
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
          {isWide && !account && (
            <Press
              accessibilityRole="link"
              style={styles.enter}
              onPress={() => router.navigate('/ingresar')}
            >
              <Text variant="small" color="onSun" style={base.enter}>
                Ingresar
              </Text>
            </Press>
          )}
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
            <SearchField {...search} />
          </View>
          <PlaceButton />
        </>
      )}
    </View>
  );
}

// En la compu, el mismo encabezado en todas las pantallas
export function SiteHeader({ search }: { search: HeadSearch }) {
  return (
    <View role="banner">
      <Backdrop />
      <HeadBar search={search} />
      <View style={{ height: 22 }} />
    </View>
  );
}

// Se escribe acá y los resultados aparecen abajo, en la misma pantalla
function SearchField({ text, onText }: HeadSearch) {
  const styles = useStyles();
  const isWide = useIsWide();
  const isAdvanced = usePathname() === '/buscar';
  return (
    <Field
      isHead
      icon="magnify"
      label="Buscá un producto o una marca"
      value={text}
      onChangeText={onText}
      onClear={() => onText('')}
      inputMode="search"
      returnKeyType="search"
      onSubmitEditing={() => {
        if (isWide && !isAdvanced && isSearching(text)) {
          openAdvanced(text.trim());
        }
      }}
    >
      {!isAdvanced && (
        <Press
          accessibilityLabel="Búsqueda avanzada"
          style={styles.advanced}
          onPress={() => openAdvanced(text.trim())}
        >
          <Icon name="tune-variant" size={23} color="fieldInk" />
          {isWide && (
            <Text variant="small" color="fieldInk">
              Búsqueda avanzada
            </Text>
          )}
        </Press>
      )}
    </Field>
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

const base = StyleSheet.create({
  enter: { fontFamily: fonts.textBold, fontSize: 15 },
});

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
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -space.s,
  },
  enter: {
    minHeight: 40,
    justifyContent: 'center',
    marginHorizontal: space.s,
    paddingHorizontal: space.l,
    borderRadius: radius.full,
    backgroundColor: colors.sun,
  },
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
  advanced: {
    minWidth: TOUCH,
    height: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: space.m,
    borderLeftWidth: 1,
    borderLeftColor: colors.fieldLine,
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
