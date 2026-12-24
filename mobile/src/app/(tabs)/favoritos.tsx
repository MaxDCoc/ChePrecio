import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { FavoriteRow } from '@/components/FavoriteRow';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { PlaceLine } from '@/components/PlaceLine';
import { Grid } from '@/components/Shelf';
import { useAlerts } from '@/hooks/useAlerts';
import { space } from '@/theme';

type Row = ReturnType<typeof useAlerts>['rows'][number];
const keyOf = ({ favorite }: Row) => favorite.id;

export default function FavoritesScreen() {
  const { rows, refetch } = useAlerts();
  return (
    <Page isTab title="Favoritos" onRefresh={refetch}>
      {rows.length === 0 ? (
        <Message
          icon="heart-outline"
          title="Todavía no guardaste nada"
          detail="Tocá el corazón de un producto y te avisamos cuando baje de precio."
          action={{
            label: 'Buscar un producto',
            onPress: () => router.navigate('/buscar'),
          }}
        />
      ) : (
        <View style={styles.list}>
          <PlaceLine />
          <Grid
            items={rows}
            keyOf={keyOf}
            min={330}
            render={(row) => <FavoriteRow {...row} />}
          />
        </View>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.l, paddingTop: 0, gap: space.s },
});
