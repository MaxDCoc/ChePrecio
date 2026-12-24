import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { dealsQuery } from '@/api/queries';
import type { Deal } from '@/api/types';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { DealCard } from '@/components/DealCard';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { PromoRow } from '@/components/PromoList';
import { Section } from '@/components/Section';
import { Grid } from '@/components/Shelf';
import { SkeletonRows } from '@/components/Skeleton';
import { useInterests } from '@/hooks/useInterests';
import { useMyPayments } from '@/hooks/usePayments';
import { usePlace } from '@/hooks/usePlace';
import { useShops, useTodayPromos } from '@/hooks/useShops';
import { space } from '@/theme';

const ALL = '';
const keyOf = (deal: Deal) => deal.id;

export default function DealsScreen() {
  const { local = ALL } = useLocalSearchParams<{ local?: string }>();
  const place = usePlace();
  const interests = useInterests();
  const { data: shops, here = [] } = useShops();
  const shop = shops?.find(({ name }) => name === local);
  // Uno de otra zona se puede abrir desde "Locales": también va en la lista
  const options = shop && !here.includes(shop) ? [shop, ...here] : here;
  const { data, error, isPlaceholderData, refetch } = useQuery({
    ...dealsQuery(place, interests, shop?.chainIds),
    // Con un local elegido, primero hay que saber cuáles son sus cadenas
    enabled: local === ALL || shops !== undefined,
  });

  return (
    <Page isTab title="Ofertas" onRefresh={refetch}>
      <View style={styles.pad}>
        <PlaceLine />
      </View>
      {shops && (
        <Chips
          label="De qué local"
          options={[
            { id: ALL, label: 'Todos' },
            ...options.map(({ name }) => ({
              id: name,
              label: name,
              picture: <BrandLogo name={name} size={28} />,
            })),
          ]}
          selected={local}
          onSelect={(name) => router.setParams({ local: name })}
        />
      )}
      {error && !data ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.length === 0 ? (
        <Message
          icon="tag-off-outline"
          title={
            local
              ? `Hoy no encontramos rebajas en ${local}`
              : 'Hoy no encontramos rebajas cerca tuyo'
          }
          detail={
            local
              ? 'Puede que haga promos en la góndola y no las publique.'
              : 'Los precios se actualizan todos los días.'
          }
          action={
            local
              ? {
                  label: 'Ver las de todos',
                  onPress: () => router.setParams({ local: ALL }),
                }
              : undefined
          }
        />
      ) : (
        <View style={[styles.deals, isPlaceholderData && styles.stale]}>
          <Grid
            items={data}
            keyOf={keyOf}
            min={164}
            render={(deal) => <DealCard deal={deal} size="small" />}
          />
        </View>
      )}
      {local ? (
        <ShopPromos shop={local} />
      ) : (
        <View style={styles.pad}>
          <Button
            kind="quiet"
            icon="credit-card-outline"
            label="Promos de bancos, billeteras y clubes"
            onPress={() => router.navigate('/promos')}
          />
        </View>
      )}
    </Page>
  );
}

// Con qué conviene pagar hoy en ese local
function ShopPromos({ shop }: { shop: string }) {
  const mine = useMyPayments();
  const { data } = useTodayPromos();
  const promos = useMemo(
    () =>
      (data ?? []).flatMap(({ issuer, promotions }) =>
        promotions
          .filter(({ shops }) => shops.includes(shop))
          .slice(0, 1)
          .map((promo) => ({ ...promo, issuers: [issuer] })),
      ),
    [data, shop],
  );
  if (promos.length === 0) return null;
  return (
    <Section
      title={`Hoy en ${shop} pagás menos con`}
      link={{ label: 'Mis tarjetas', href: '/tarjetas' }}
    >
      <View style={styles.pad}>
        <Card style={styles.promos}>
          {promos.map((promo, i) => (
            <PromoRow
              key={promo.issuers[0]}
              promo={promo}
              shops={[shop]}
              isMine={mine.has(promo.issuers[0])}
              isFirst={i === 0}
            />
          ))}
        </Card>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.l },
  deals: { paddingHorizontal: space.l, paddingVertical: space.m },
  stale: { opacity: 0.55 },
  promos: { paddingVertical: space.xs },
});
