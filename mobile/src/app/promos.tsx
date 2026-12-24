import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { IssuerPromotions } from '@/api/types';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chips } from '@/components/Chips';
import { ErrorMessage, Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PromoRow } from '@/components/PromoList';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { togglePayment, useMyPayments } from '@/hooks/usePayments';
import { useTodayPromos } from '@/hooks/useShops';
import { tick } from '@/lib/haptics';
import { space } from '@/theme';

const FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'mine', label: 'Las mías' },
  { id: 'bank', label: 'Bancos' },
  { id: 'wallet', label: 'Billeteras' },
  { id: 'club', label: 'Clubes' },
] as const;
type Filter = (typeof FILTERS)[number]['id'];

export default function PromosScreen() {
  // El banco que se tocó en el inicio
  const { con } = useLocalSearchParams<{ con?: string }>();
  const mine = useMyPayments();
  const [filter, setFilter] = useState<Filter>('all');
  const { data, error, refetch } = useTodayPromos();
  const shown = useMemo(() => {
    const sorted = data ?? [];
    if (con) return sorted.filter(({ issuer }) => issuer === con);
    if (filter === 'all') return sorted;
    return sorted.filter(({ issuer, kind }) =>
      filter === 'mine' ? mine.has(issuer) : kind === filter,
    );
  }, [con, data, filter, mine]);

  return (
    <Page
      isNarrow
      title={con ? `Hoy con ${con}` : 'Promos de hoy'}
      onRefresh={refetch}
    >
      {!con && (
        <Chips
          label="Qué promos mostrar"
          options={[...FILTERS]}
          selected={filter}
          onSelect={setFilter}
        />
      )}
      {!data ? (
        error ? (
          <ErrorMessage error={error} onRetry={() => void refetch()} />
        ) : (
          <SkeletonRows />
        )
      ) : shown.length === 0 ? (
        filter === 'mine' && mine.size === 0 ? (
          <Message
            icon="credit-card-plus-outline"
            title="Todavía no marcaste qué tenés"
            detail="Elegí tus tarjetas, billeteras y clubes, y acá quedan solo las que te sirven."
            action={{
              label: 'Elegir mis tarjetas',
              onPress: () => router.navigate('/tarjetas'),
            }}
          />
        ) : (
          <Message
            icon="calendar-remove-outline"
            title="Hoy no hay promos"
            detail="Cambian todos los días: fijate mañana."
          />
        )
      ) : (
        <View style={styles.list}>
          {shown.map((one) => (
            <Issuer
              key={one.issuer}
              data={one}
              isMine={mine.has(one.issuer)}
              hasTitle={!con}
            />
          ))}
          {con && (
            <Button
              kind="quiet"
              label="Ver todas las promos de hoy"
              onPress={() => router.setParams({ con: undefined })}
            />
          )}
          <Text variant="small">
            Son las que publican los bancos y los supermercados. Antes de pagar,
            fijate las condiciones en su página.
          </Text>
        </View>
      )}
    </Page>
  );
}

function Issuer({
  data: { issuer, promotions },
  isMine,
  hasTitle,
}: {
  data: IssuerPromotions;
  isMine: boolean;
  hasTitle: boolean;
}) {
  return (
    <Card>
      <View style={styles.head}>
        {hasTitle && <BrandLogo name={issuer} size={46} />}
        {hasTitle ? (
          <Text
            variant="heading"
            accessibilityRole="header"
            style={styles.issuer}
          >
            {issuer}
          </Text>
        ) : (
          <View style={styles.issuer} />
        )}
        <Button
          kind={isMine ? 'primary' : 'quiet'}
          icon={isMine ? 'check' : 'plus'}
          label={isMine ? 'Lo tenés' : 'Lo tengo'}
          accessibilityRole="checkbox"
          aria-checked={isMine}
          accessibilityLabel={`Tengo ${issuer}`}
          onPress={() => {
            tick();
            togglePayment(issuer);
          }}
        />
      </View>
      {promotions.map((promo, i) => (
        <PromoRow
          key={promo.id}
          promo={promo}
          shops={promo.shops}
          isFirst={i === 0}
          hasIssuer={false}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.l, paddingTop: space.s, gap: space.m },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  issuer: { flex: 1 },
});
