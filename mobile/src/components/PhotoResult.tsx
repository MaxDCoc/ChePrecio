import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import type { PhotoMatch } from '@/api/types';
import { tidy } from '@/lib/format';
import { NO_FILTERS, toAddress } from '@/lib/search';
import { space } from '@/theme';
import { Button } from './Button';
import { Message } from './Message';
import { Page } from './Page';
import { ProductRow } from './ProductRow';
import { Text } from './Text';

const search = (text: string) =>
  router.push({
    pathname: '/buscar',
    params: toAddress({ ...NO_FILTERS, text }),
  });

// Lo que se reconoció en la foto, para tocar el que es
export function PhotoResult({
  match: { text, products },
  onRetry,
}: {
  match: PhotoMatch;
  onRetry: () => void;
}) {
  if (!text) {
    return (
      <Page isNarrow title="Tu foto">
        <Message
          icon="camera-off-outline"
          title="No pudimos reconocer el producto"
          detail="Probá con más luz, de cerca y con la marca a la vista."
          action={{ label: 'Probar con otra foto', onPress: onRetry }}
        />
      </Page>
    );
  }
  const name = tidy(text);
  if (products.length === 0) {
    return (
      <Page isNarrow title="Tu foto">
        <Message
          icon="magnify-close"
          title={`Parece “${name}”, y todavía no lo tenemos`}
          detail="Quizás está con otro nombre."
          action={{ label: 'Buscarlo a mano', onPress: () => search(text) }}
        />
      </Page>
    );
  }
  return (
    <Page isNarrow title="¿Cuál de estos es?">
      <View style={styles.content}>
        <Text color="soft">En tu foto vimos “{name}”.</Text>
        <View style={styles.list}>
          {products.map((product) => (
            <ProductRow key={product.id} product={product} />
          ))}
        </View>
        <Button
          kind="quiet"
          icon="magnify"
          label="Ninguno: buscarlo a mano"
          onPress={() => search(text)}
        />
        <Button
          kind="quiet"
          icon="camera"
          label="Probar con otra foto"
          onPress={onRetry}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: 0, gap: space.m },
  list: { gap: space.s + 2 },
});
