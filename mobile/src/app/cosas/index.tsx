import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAccount } from '@/account';
import type { OwnedItem } from '@/api/types';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { ErrorMessage, Message } from '@/components/Message';
import { NeedsAccount } from '@/components/NeedsAccount';
import { Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { ProductImage } from '@/components/ProductImage';
import { SkeletonRows } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useItems } from '@/hooks/useItems';
import { compareWithUsual, describeItem, itemName } from '@/lib/items';
import { fonts, radius, space, themed } from '@/theme';

const add = () => router.push('/cosas/nueva');

export default function ItemsScreen() {
  const account = useAccount();
  const { data, error, refetch } = useItems();
  return (
    <Page isNarrow title="Mis cosas" onRefresh={account ? refetch : undefined}>
      {!account ? (
        <NeedsAccount
          icon="calendar-clock"
          title="¿Cuánto te duró?"
          detail="Contá cuánto te duran las cosas de tu casa. Con lo que cuentan todos se sabe qué marcas duran de verdad. Hace falta una cuenta para que cada uno cuente una sola vez."
          back="/cosas"
        />
      ) : error && !data ? (
        <ErrorMessage error={error} onRetry={() => void refetch()} />
      ) : !data ? (
        <SkeletonRows />
      ) : data.length === 0 ? (
        <Message
          icon="calendar-clock"
          title="¿Cuánto te duró?"
          detail="Sumá la heladera, el lavarropas, el celular o lo que quieras. Con lo que cuentan todos se sabe qué marcas duran de verdad."
          action={{ label: 'Sumar lo primero', onPress: add }}
        />
      ) : (
        <View style={base.list}>
          {data.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))}
          <Button icon="plus" label="Sumar otra" onPress={add} />
        </View>
      )}
    </Page>
  );
}

function ItemRow({ item }: { item: OwnedItem }) {
  const styles = useStyles();
  const usual = compareWithUsual(item);
  const name = itemName(item);
  return (
    <Press
      accessibilityRole="link"
      accessibilityHint="Abre para corregirlo o borrarlo"
      depth={0.985}
      style={styles.row}
      onPress={() =>
        router.push({ pathname: '/cosas/[id]', params: { id: item.id } })
      }
    >
      <ProductImage url={item.imageUrl} size={64} />
      <View style={base.text}>
        <Text variant="strong" numberOfLines={2}>
          {name}
        </Text>
        <Text variant="small" color="ink">
          {describeItem(item)}
        </Text>
        {usual && (
          <Text
            variant="small"
            color={usual.isGood ? 'good' : 'bad'}
            style={base.usual}
          >
            {usual.text}
          </Text>
        )}
      </View>
      <Icon name="pencil-outline" size={20} color="soft" />
    </Press>
  );
}

const base = StyleSheet.create({
  list: { padding: space.l, paddingTop: space.s, gap: space.s + 2 },
  text: { flex: 1, gap: 2 },
  usual: { fontFamily: fonts.textBold },
});

const useStyles = themed((colors, { isDark }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: 10,
    paddingRight: 14,
    borderRadius: radius.l,
    borderWidth: isDark ? 1.5 : 0,
    borderColor: colors.cardLine,
    backgroundColor: colors.card,
  },
}));
