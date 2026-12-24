import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import type { Offer, Promotion } from '@/api/types';
import { useMyPayments } from '@/hooks/usePayments';
import {
  promoAudience,
  promoBenefit,
  promoIssuers,
  promoLimits,
} from '@/lib/promos';
import { fonts, radius, space, themed, useColors } from '@/theme';
import { LogoRow } from './BrandLogo';
import { Button } from './Button';
import { Card } from './Card';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

const FIRST = 3;

interface Props {
  promos: Promotion[];
  offers: Offer[];
}

// Las promos de hoy en las cadenas que se ven, primero las que puede usar
export function PromoList({ promos, offers }: Props) {
  const mine = useMyPayments();
  const [showAll, setShowAll] = useState(false);
  const isMine = (promo: Promotion) =>
    promo.issuers.some((issuer) => mine.has(issuer));
  const sorted = useMemo(
    () => [...promos].sort((a, b) => Number(isMine(b)) - Number(isMine(a))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [promos, mine],
  );
  if (promos.length === 0) return null;

  const chains = new Map(offers.map((offer) => [offer.chainId, offer.chain]));
  const visible = showAll ? sorted : sorted.slice(0, FIRST);
  return (
    <View style={styles.list}>
      <Text variant="heading" accessibilityRole="header">
        Pagalo menos hoy
      </Text>
      <Card style={styles.card}>
        {visible.map((promo, i) => (
          <PromoRow
            key={promo.id}
            promo={promo}
            shops={[
              ...new Set(promo.chainIds.flatMap((id) => chains.get(id) ?? [])),
            ]}
            isMine={isMine(promo)}
            isFirst={i === 0}
          />
        ))}
      </Card>
      <View style={styles.actions}>
        {promos.length > FIRST && !showAll && (
          <Button
            kind="quiet"
            label={`Ver las ${promos.length} promos`}
            onPress={() => setShowAll(true)}
          />
        )}
        {mine.size === 0 && (
          <Button
            kind="quiet"
            icon="credit-card-plus-outline"
            label="Elegir mis tarjetas"
            onPress={() => router.navigate('/tarjetas')}
          />
        )}
      </View>
    </View>
  );
}

export function PromoRow({
  promo,
  shops,
  isMine,
  isFirst,
  // En la pantalla de un banco, su nombre ya está arriba
  hasIssuer = true,
}: {
  promo: Promotion;
  shops: string[];
  isMine?: boolean;
  isFirst?: boolean;
  hasIssuer?: boolean;
}) {
  const colors = useColors();
  const themedStyles = useStyles();
  const limits = promoLimits(promo);
  const audience = promoAudience(promo);
  const [amount, ...rest] = promoBenefit(promo).split(' ');
  const { url } = promo;
  return (
    <Press
      accessibilityRole={url ? 'link' : 'none'}
      disabled={!url}
      depth={0.985}
      style={[
        styles.promo,
        !isFirst && { borderTopWidth: 1, borderTopColor: colors.line },
      ]}
      onPress={() => {
        if (url) void Linking.openURL(url).catch(() => {});
      }}
    >
      <View style={styles.benefit}>
        <Text variant="title" numberOfLines={1} maxFontSizeMultiplier={1.15}>
          {amount}
        </Text>
        <Text variant="small" style={styles.word}>
          {promo.percentOff ? 'menos' : rest.join(' ')}
        </Text>
      </View>
      <View style={styles.text}>
        {hasIssuer && (
          <View style={styles.issuer}>
            {promo.issuers.length > 0 && (
              <LogoRow names={promo.issuers} size={30} max={4} />
            )}
            <Text variant="strong" style={styles.name}>
              {promoIssuers(promo)}
            </Text>
            {isMine && (
              <View style={themedStyles.mine}>
                <Text variant="small" color="onSun" style={styles.bold}>
                  Lo tenés
                </Text>
              </View>
            )}
          </View>
        )}
        {!hasIssuer && <LogoRow names={shops} size={34} max={6} />}
        <Text
          variant={hasIssuer ? 'small' : 'strong'}
          color={hasIssuer ? 'soft' : 'ink'}
        >
          En {shops.join(', ')}
        </Text>
        {audience && (
          <View style={styles.audience}>
            <Icon
              name="card-account-details-star-outline"
              size={17}
              color="fair"
            />
            <Text variant="small" color="fair" style={styles.who}>
              {audience}
            </Text>
          </View>
        )}
        {(limits || promo.percentOff) && (
          <Text variant="small">{limits ?? 'Sin tope'}</Text>
        )}
      </View>
      {url && <Icon name="open-in-new" size={18} color="soft" />}
    </Press>
  );
}

const styles = StyleSheet.create({
  list: { marginTop: space.xl, gap: space.m },
  card: { paddingVertical: space.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.m,
  },
  benefit: { width: 78 },
  word: { lineHeight: 16 },
  text: { flex: 1, gap: 1 },
  issuer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  name: { flexShrink: 1 },
  audience: { flexDirection: 'row', gap: 5 },
  who: { flex: 1 },
  bold: { fontFamily: fonts.textBold, fontSize: 12.5, lineHeight: 17 },
});

const useStyles = themed((colors) => ({
  mine: {
    paddingHorizontal: space.s,
    borderRadius: radius.full,
    backgroundColor: colors.sun,
  },
}));
