import { StyleSheet, View } from 'react-native';
import type { ShopBrand } from '@/api/types';
import { ErrorMessage } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { Section } from '@/components/Section';
import { Grid } from '@/components/Shelf';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { ShopTile } from '@/components/Tiles';
import { useShops } from '@/hooks/useShops';
import { space } from '@/theme';

const keyOf = (shop: ShopBrand) => shop.name;

export default function ShopsScreen() {
  const { here, away, error, refetch } = useShops();
  return (
    <Page title="Locales" onRefresh={refetch}>
      <Text color="soft" style={styles.pad}>
        Tocá uno para ver qué tiene rebajado hoy y con qué conviene pagar.
      </Text>
      <View style={styles.pad}>
        <PlaceLine />
      </View>
      {here ? (
        <>
          <Shops shops={here} />
          {away.length > 0 && (
            <Section title="En otras zonas">
              <Shops shops={away} />
            </Section>
          )}
        </>
      ) : error ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : (
        <SkeletonRows />
      )}
    </Page>
  );
}

const Shops = ({ shops }: { shops: ShopBrand[] }) => (
  <View style={styles.pad}>
    <Grid
      items={shops}
      keyOf={keyOf}
      min={104}
      render={(shop) => <ShopTile shop={shop} />}
    />
  </View>
);

const styles = StyleSheet.create({
  pad: { paddingHorizontal: space.l, paddingBottom: space.l },
});
