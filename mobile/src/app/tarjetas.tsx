import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { paymentOptionsQuery } from '@/api/queries';
import type { Club } from '@/api/types';
import { BrandLogo } from '@/components/BrandLogo';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { Icon } from '@/components/Icon';
import { ErrorMessage } from '@/components/Message';
import { Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { togglePayment, useMyPayments } from '@/hooks/usePayments';
import { fold } from '@/lib/format';
import { tick } from '@/lib/haptics';
import { radius, space, themed, TOUCH, useColors } from '@/theme';

export default function PaymentsScreen() {
  const mine = useMyPayments();
  const { data, error, refetch } = useQuery(paymentOptionsQuery());
  const [search, setSearch] = useState('');
  const banks = useMemo(
    () => data?.banks.filter((name) => fold(name).includes(fold(search))) ?? [],
    [data, search],
  );
  return (
    <Page isNarrow title="Mis tarjetas y clubes" onRefresh={refetch}>
      <View style={styles.content}>
        <Text color="soft">
          Marcá lo que tenés y en cada producto te decimos cuánto pagás vos.
          Queda solo en este dispositivo: nunca te pedimos números de tarjeta.
        </Text>
        {!data ? (
          error ? (
            <ErrorMessage error={error} onRetry={() => void refetch()} />
          ) : (
            <SkeletonRows />
          )
        ) : (
          <>
            <Text variant="heading" accessibilityRole="header">
              Clubes de descuentos
            </Text>
            <Card style={styles.clubs}>
              {data.clubs.map((club, i) => (
                <ClubRow
                  key={club.name}
                  club={club}
                  isMine={mine.has(club.name)}
                  isFirst={i === 0}
                />
              ))}
            </Card>
            <Text variant="heading" accessibilityRole="header">
              Billeteras
            </Text>
            <Options names={data.wallets} mine={mine} />
            <Text variant="heading" accessibilityRole="header">
              Bancos
            </Text>
            <Field
              icon="magnify"
              label="Buscá tu banco"
              value={search}
              onChangeText={setSearch}
              onClear={() => setSearch('')}
            />
            {banks.length > 0 ? (
              <Options names={banks} mine={mine} />
            ) : (
              <Text color="soft">
                No tenemos promos de ese banco por ahora.
              </Text>
            )}
          </>
        )}
      </View>
    </Page>
  );
}

const toggle = (name: string) => {
  tick();
  togglePayment(name);
};

function Options({
  names,
  mine,
}: {
  names: string[];
  mine: ReadonlySet<string>;
}) {
  const themedStyles = useStyles();
  return (
    <View style={styles.options}>
      {names.map((name) => {
        const isMine = mine.has(name);
        return (
          <Press
            key={name}
            accessibilityRole="checkbox"
            aria-checked={isMine}
            style={[themedStyles.option, isMine && themedStyles.mine]}
            onPress={() => toggle(name)}
          >
            <BrandLogo name={name} size={34} />
            <Text
              variant="strong"
              color={isMine ? 'onSun' : 'ink'}
              style={styles.name}
            >
              {name}
            </Text>
            <Icon
              name={isMine ? 'check-circle' : 'circle-outline'}
              size={21}
              color={isMine ? 'onSun' : 'soft'}
            />
          </Press>
        );
      })}
    </View>
  );
}

function ClubRow({
  club: { name, shop, isFree, about, url, hasPrices },
  isMine,
  isFirst,
}: {
  club: Club;
  isMine: boolean;
  isFirst: boolean;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.club,
        !isFirst && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}
    >
      <Press
        accessibilityRole="checkbox"
        aria-checked={isMine}
        accessibilityLabel={`Soy de ${name}`}
        depth={0.985}
        style={styles.clubMain}
        onPress={() => toggle(name)}
      >
        <Icon
          name={isMine ? 'check-circle' : 'circle-outline'}
          size={26}
          color={isMine ? 'good' : 'soft'}
        />
        <BrandLogo name={name} size={42} />
        <View style={styles.clubText}>
          <Text variant="strong">{name}</Text>
          <Text variant="small">
            {[shop && `En ${shop}`, isFree ? 'gratis' : 'pago']
              .filter(Boolean)
              .join(', ')
              .replace(/^./, (first) => first.toUpperCase())}
            . {about}
          </Text>
          {!hasPrices && (
            <Text variant="small" color="fair">
              Sus descuentos se ven solo en su app.
            </Text>
          )}
        </View>
      </Press>
      {url && !isMine && (
        <Button
          kind="quiet"
          label="Sumarme"
          accessibilityRole="link"
          accessibilityLabel={`Sumarme a ${name}, en su página`}
          onPress={() => void Linking.openURL(url).catch(() => {})}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
  clubs: { paddingVertical: space.xs },
  club: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m,
  },
  clubMain: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 200,
    flexDirection: 'row',
    gap: space.m,
  },
  clubText: { flex: 1, gap: 1 },
  name: { flexShrink: 1 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
});

const useStyles = themed((colors) => ({
  option: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingLeft: 7,
    paddingRight: space.m,
    borderRadius: radius.m + 2,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  mine: { backgroundColor: colors.sun, borderColor: colors.sun },
}));
