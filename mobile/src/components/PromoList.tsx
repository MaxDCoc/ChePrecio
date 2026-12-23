import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import type { Offer, Promotion } from '@/api/types';
import { promoBenefit, promoIssuers, promoLimits } from '@/lib/promos';
import { colors, space, TOUCH } from '@/theme';
import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

const FIRST = 4;

interface Props {
  promos: Promotion[];
  offers: Offer[];
}

// Las promos de hoy con tarjetas y billeteras, en las cadenas que se ven
export function PromoList({ promos, offers }: Props) {
  const [showAll, setShowAll] = useState(false);
  if (promos.length === 0) return null;

  const chains = new Map(offers.map((offer) => [offer.chainId, offer.chain]));
  const visible = showAll ? promos : promos.slice(0, FIRST);
  return (
    <View style={styles.list}>
      <Text variant="heading">Promos de hoy con tarjetas y billeteras</Text>
      {visible.map((promo) => {
        const names = [
          ...new Set(
            promo.chainIds.map((id) => chains.get(id)).filter(Boolean),
          ),
        ];
        const limits = promoLimits(promo);
        return (
          <Pressable
            key={promo.id}
            accessibilityRole={promo.url ? 'link' : undefined}
            disabled={!promo.url}
            style={({ pressed }) => [styles.promo, pressed && styles.pressed]}
            onPress={() => {
              if (promo.url) void Linking.openURL(promo.url).catch(() => {});
            }}
          >
            <Text variant="price" style={styles.benefit}>
              {promoBenefit(promo)}
            </Text>
            <View style={styles.text}>
              <Text variant="strong">{promoIssuers(promo)}</Text>
              <Text variant="small">
                En {names.join(', ')}
                {limits && `. ${limits}`}
              </Text>
            </View>
            {promo.url && <Icon name="open-in-new" size={18} color="inkSoft" />}
          </Pressable>
        );
      })}
      {promos.length > FIRST && !showAll && (
        <Button
          kind="quiet"
          label={`Ver las ${promos.length} promos`}
          onPress={() => setShowAll(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.l, paddingTop: space.xl, gap: space.s },
  promo: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.s,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { opacity: 0.6 },
  benefit: { width: 72, color: colors.good },
  text: { flex: 1 },
});
