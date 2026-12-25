import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  type LayoutChangeEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { categoriesQuery, dealsQuery, queryClient } from '@/api/queries';
import type {
  CategoryResult,
  Department,
  IssuerPromotions,
  ProductResult,
  ShopBrand,
} from '@/api/types';
import { Backdrop } from '@/components/Backdrop';
import { Card } from '@/components/Card';
import { DealsStage } from '@/components/DealsStage';
import { Doors } from '@/components/Doors';
import { FirstTime } from '@/components/FirstTime';
import { MenuRow } from '@/components/MenuRow';
import { ErrorMessage } from '@/components/Message';
import { Section } from '@/components/Section';
import { Shelf } from '@/components/Shelf';
import { QuickResults } from '@/components/QuickResults';
import { HeadBar, isSearching } from '@/components/SiteHeader';
import {
  BankTile,
  CategoryTile,
  RecentTile,
  ShopTile,
} from '@/components/Tiles';
import { useEntranceDone } from '@/hooks/useEntrance';
import { useInterests } from '@/hooks/useInterests';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { useRecents } from '@/hooks/useRecents';
import { useShops, useTodayPromos } from '@/hooks/useShops';
import { MAX_WIDE, space, useColors, useIsWide, useTheme } from '@/theme';
import { HEAD_POINT } from '@/theme/Fabric';

export default function HomeScreen() {
  const colors = useColors();
  const { key } = useTheme();
  const isWide = useIsWide();
  const place = usePlace();
  const mine = useMyPayments();
  const recents = useRecents();
  const isReady = useEntranceDone();
  const interests = useInterests();
  const deals = useQuery(dealsQuery(place, interests));
  const { data: banks } = useTodayPromos();
  const { data } = useQuery(categoriesQuery());
  const categories = useMemo(
    () => data && firstMine(data, interests),
    [data, interests],
  );
  const { here: shops } = useShops();
  const myBanks = banks?.slice(0, 10) ?? [];

  const [text, setText] = useState('');
  const closeSearch = useCallback(() => setText(''), []);
  const hasResults = isSearching(text);

  const [head, setHead] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const refresh = async () => {
    setIsRefreshing(true);
    await queryClient.invalidateQueries();
    setIsRefreshing(false);
  };

  // Las puertas se animan cuando se ven enteras
  const [screen, setScreen] = useState(0);
  const [doorsEnd, setDoorsEnd] = useState(Infinity);
  const [scroll, setScroll] = useState(0);
  const onDoors = useCallback(
    ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      // Mide cero mientras se ven los resultados de una búsqueda
      if (layout.height > 0) setDoorsEnd(layout.y + layout.height * 0.7);
    },
    [],
  );
  const seesDoors = isReady && scroll + screen >= doorsEnd;

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      onLayout={({ nativeEvent }) => setScreen(nativeEvent.layout.height)}
      scrollEventThrottle={64}
      onScroll={({ nativeEvent }) => {
        // Después de la animación, la posición no cambia nada
        if (!seesDoors) setScroll(nativeEvent.contentOffset.y);
      }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => void refresh()}
          tintColor={colors.onHead}
        />
      }
    >
      <View>
        <Backdrop head={head} />
        <View
          onLayout={({ nativeEvent }) => setHead(nativeEvent.layout.height)}
        >
          <HeadBar search={{ text, onText: setText }} />
          <View style={styles.headEnd} />
        </View>
        {/* Queda montado: al borrar lo escrito, está como se dejó */}
        <View
          style={[
            styles.width,
            { paddingTop: HEAD_POINT[key] ?? 0 },
            hasResults && styles.hidden,
          ]}
        >
          {deals.error && !deals.data ? (
            <View style={[styles.error, { backgroundColor: colors.card }]}>
              <ErrorMessage
                error={deals.error}
                onRetry={() => void refresh()}
              />
            </View>
          ) : (
            <DealsStage deals={deals.data} isReady={isReady} />
          )}
        </View>
      </View>

      {hasResults && (
        <View style={styles.width}>
          <QuickResults text={text.trim()} onClose={closeSearch} />
        </View>
      )}
      <View style={[styles.width, hasResults && styles.hidden]}>
        <FirstTime />
        <View onLayout={onDoors}>
          <Doors example={deals.data?.[0]} isVisible={seesDoors} />
        </View>
      </View>
      <View style={[styles.width, hasResults && styles.hidden]}>
        {myBanks.length > 0 && (
          <Section
            title="Hoy pagás menos con"
            link={{ label: 'Mis tarjetas', href: '/tarjetas' }}
          >
            <Shelf
              items={myBanks}
              keyOf={bankKey}
              width={232}
              min={220}
              render={(bank) => (
                <BankTile bank={bank} isMine={mine.has(bank.issuer)} />
              )}
            />
          </Section>
        )}
        {interests.length === 0 && (
          <View style={styles.invite}>
            <Card style={styles.inviteCard}>
              <MenuRow
                isFirst
                icon="star-outline"
                title="Elegí qué querés ver"
                detail="Y sus ofertas te aparecen primero"
                onPress={() => router.navigate('/gustos')}
              />
            </Card>
          </View>
        )}
        {categories && categories.length > 0 && (
          <Section
            title="Lo más buscado"
            link={{ label: 'Ver todas', href: '/categorias' }}
          >
            <Shelf
              items={categories}
              keyOf={categoryKey}
              width={92}
              min={104}
              rows={isWide ? 2 : 1}
              render={(category) => <CategoryTile category={category} />}
            />
          </Section>
        )}
        {recents.length > 0 && (
          <Section title="Lo que miraste">
            <Shelf
              items={recents}
              keyOf={productKey}
              width={262}
              min={250}
              render={(product) => <RecentTile product={product} />}
            />
          </Section>
        )}
        {shops && shops.length > 0 && (
          <Section
            title="Locales"
            link={{ label: 'Ver todos', href: '/locales' }}
          >
            <Shelf
              items={shops.slice(0, 16)}
              keyOf={shopKey}
              width={118}
              min={122}
              rows={2}
              render={(shop) => <ShopTile shop={shop} />}
            />
          </Section>
        )}
      </View>
    </ScrollView>
  );
}

// Las de los rubros elegidos, adelante; el resto queda en su orden
const firstMine = (categories: CategoryResult[], interests: Department[]) => {
  const isMine = ({ department }: CategoryResult) =>
    department !== null && interests.includes(department);
  return [
    ...categories.filter(isMine),
    ...categories.filter((one) => !isMine(one)),
  ];
};

const bankKey = (bank: IssuerPromotions) => bank.issuer;
const categoryKey = (category: CategoryResult) => String(category.id);
const productKey = (product: ProductResult) => product.id;
const shopKey = (shop: ShopBrand) => shop.name;

const styles = StyleSheet.create({
  content: { paddingBottom: space.xxl + space.s },
  headEnd: { height: space.s },
  hidden: { display: 'none' },
  width: {
    width: '100%',
    maxWidth: MAX_WIDE + space.l * 2,
    alignSelf: 'center',
  },
  invite: { paddingHorizontal: space.l, paddingTop: space.xl },
  inviteCard: { paddingVertical: space.xs },
  error: { margin: space.l, marginBottom: 30, borderRadius: 24 },
});
