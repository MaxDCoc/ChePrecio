import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Deal } from '@/api/types';
import { radius, space, useColors, useIsWide } from '@/theme';
import { DealCard } from './DealCard';
import { Dots } from './Dots';
import { SectionTitle } from './Section';
import { Shelf } from './Shelf';
import { Bone } from './Skeleton';

const COUNT = 8;
const CARD_HEIGHT = 330;
const keyOf = (deal: Deal) => deal.id;

// Lo que más bajó hoy, sobre la tela del tema. El banderín cae en la tarjeta
// que se está mirando.
export function DealsStage({
  deals,
  isReady,
}: {
  deals?: Deal[];
  // Terminó la entrada: ya se puede animar
  isReady: boolean;
}) {
  const colors = useColors();
  const isWide = useIsWide();
  const [current, setCurrent] = useState(0);
  // Los que ya cayeron quedan colgados
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set());
  useEffect(() => {
    if (isReady && deals) setSeen((before) => new Set(before).add(current));
  }, [current, deals, isReady]);

  const shown = deals?.slice(0, COUNT);
  return (
    <View style={styles.stage}>
      <SectionTitle
        title="Lo que más bajó hoy"
        color="onBrand"
        link={{ label: 'Ver todo', href: '/ofertas' }}
      />
      {shown ? (
        <Shelf
          items={shown}
          keyOf={keyOf}
          width={284}
          min={236}
          onScroll={setCurrent}
          render={(deal, index) => (
            <DealCard
              deal={deal}
              delay={
                isWide
                  ? isReady
                    ? index * 130
                    : undefined
                  : index === current || seen.has(index)
                    ? 0
                    : undefined
              }
            />
          )}
        />
      ) : (
        <View style={styles.loading} accessibilityLabel="Cargando las ofertas">
          {Array.from({ length: isWide ? 4 : 2 }, (_, i) => (
            <View
              key={i}
              style={[
                styles.bone,
                { backgroundColor: colors.card },
                isWide ? { flex: 1 } : { width: 284 },
              ]}
            >
              <Bone width="70%" height={150} round={radius.m} />
              <Bone height={16} />
              <Bone width="55%" height={36} />
            </View>
          ))}
        </View>
      )}
      {!isWide && <Dots count={shown?.length ?? COUNT} current={current} />}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { paddingTop: space.s, paddingBottom: 32 },
  loading: {
    flexDirection: 'row',
    gap: space.m,
    paddingHorizontal: space.l,
    overflow: 'hidden',
  },
  bone: {
    height: CARD_HEIGHT,
    padding: 14,
    gap: space.l,
    justifyContent: 'flex-end',
    borderRadius: radius.xl - 2,
  },
});
