import { router } from 'expo-router';
import { type ReactNode, useCallback, useState } from 'react';
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MAX_WIDE,
  MAX_WIDTH,
  space,
  TOUCH,
  useColors,
  useIsWide,
} from '@/theme';
import { HeaderButton } from './HeaderButton';
import type { IconName } from './Icon';
import { QuickResults } from './QuickResults';
import { type HeadSearch, isSearching, SiteHeader } from './SiteHeader';
import { Text } from './Text';

export const goBack = () =>
  router.canGoBack() ? router.back() : router.replace('/');

interface Props {
  title?: string;
  // Las del menú no tienen a dónde volver
  isTab?: boolean;
  // Un botón a la derecha del título
  action?: { icon: IconName; label: string; onPress: () => void } | null;
  // Una sola columna, para leer cómodo en la compu
  isNarrow?: boolean;
  // Lo que queda fijo arriba en el celular, como un buscador
  pinned?: ReactNode;
  // Lo que queda fijo abajo
  footer?: ReactNode;
  onRefresh?: () => Promise<unknown>;
  // La búsqueda avanzada usa el buscador del encabezado para lo suyo
  search?: HeadSearch;
  children: ReactNode;
}

// El marco de todas las pantallas menos el inicio
export function Page({
  title,
  isTab,
  action,
  isNarrow,
  pinned,
  footer,
  onRefresh,
  search,
  children,
}: Props) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const isWide = useIsWide();
  const [isRefreshing, setIsRefreshing] = useState(false);
  // En la compu se busca desde cualquier pantalla, sin salir de ella
  const [text, setText] = useState('');
  const closeSearch = useCallback(() => setText(''), []);
  const hasResults = isWide && !search && isSearching(text);

  const bar = (
    <View style={[styles.bar, isWide && styles.wideBar]}>
      {!isTab && (
        <View style={styles.back}>
          <HeaderButton icon="arrow-left" label="Volver" onPress={goBack} />
        </View>
      )}
      {title ? (
        <Text
          variant="title"
          accessibilityRole="header"
          numberOfLines={2}
          style={styles.title}
        >
          {title}
        </Text>
      ) : (
        <View style={styles.title} />
      )}
      {action && <HeaderButton {...action} />}
    </View>
  );
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.page, { backgroundColor: colors.bg }]}
    >
      {!isWide && (
        <View style={{ paddingTop: top }}>
          {bar}
          {pinned}
        </View>
      )}
      <ScrollView
        style={styles.page}
        contentContainerStyle={{
          paddingBottom: space.xxl + (footer || isTab ? 0 : bottom),
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          onRefresh && (
            <RefreshControl
              refreshing={isRefreshing}
              tintColor={colors.ink}
              onRefresh={() => {
                setIsRefreshing(true);
                void onRefresh().finally(() => setIsRefreshing(false));
              }}
            />
          )
        }
      >
        {isWide && <SiteHeader search={search ?? { text, onText: setText }} />}
        <View
          style={[
            styles.content,
            {
              maxWidth:
                (isNarrow && !hasResults ? MAX_WIDTH : MAX_WIDE) + space.l * 2,
            },
          ]}
        >
          {hasResults && (
            <QuickResults text={text.trim()} onClose={closeSearch} />
          )}
          {/* Queda montado: al borrar lo escrito, está como se dejó */}
          <View style={hasResults && styles.hidden}>
            {isWide && bar}
            {isWide && pinned}
            {children}
          </View>
        </View>
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  hidden: { display: 'none' },
  content: { width: '100%', alignSelf: 'center' },
  bar: {
    minHeight: TOUCH + 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.l,
    paddingRight: space.s,
    gap: space.xs,
  },
  wideBar: { paddingTop: space.m },
  back: { marginLeft: -space.m },
  title: { flex: 1 },
});
