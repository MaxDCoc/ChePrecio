import { type ReactNode, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { MAX_WIDE, space, useIsWide } from '@/theme';

interface GridProps<T> {
  items: T[];
  keyOf: (item: T) => string;
  render: (item: T, index: number) => ReactNode;
  // El ancho mínimo de cada columna: entran todas las que se pueda
  min: number;
  gap?: number;
  // Hasta cuántas filas se muestran
  rows?: number;
}

export function Grid<T>({
  items,
  keyOf,
  render,
  min,
  gap = space.m,
  rows = Infinity,
}: GridProps<T>) {
  // Hasta medirse, calcula el ancho por la pantalla: si esperara, la sección
  // aparecería vacía y después empujaría todo para abajo
  const { width: screen } = useWindowDimensions();
  const [measured, setWidth] = useState(0);
  const width = measured || Math.min(screen - space.l * 2, MAX_WIDE);
  const columns = Math.max(1, Math.floor((width + gap) / (min + gap)));
  const cell = (width - gap * (columns - 1)) / columns;
  // Una fila a medias parece un error: se completa o no se muestra
  const shown = items.slice(0, columns * rows);
  return (
    <View
      style={[styles.grid, { gap }]}
      onLayout={({ nativeEvent }) =>
        setWidth(Math.floor(nativeEvent.layout.width))
      }
    >
      {shown.map((item, index) => (
        <View key={keyOf(item)} style={{ width: cell }}>
          {render(item, index)}
        </View>
      ))}
    </View>
  );
}

interface ShelfProps<T> extends Omit<GridProps<T>, 'min'> {
  // El ancho de cada tarjeta en el celular
  width: number;
  min?: number;
  onScroll?: (index: number) => void;
}

// En el celular, una fila que se desliza con el dedo. En la compu, una grilla:
// con el mouse es incómodo deslizar para el costado.
export function Shelf<T>({
  items,
  keyOf,
  render,
  width,
  min = width,
  gap = space.m,
  rows = 1,
  onScroll,
}: ShelfProps<T>) {
  const isWide = useIsWide();
  if (isWide) {
    return (
      <View style={styles.wide}>
        <Grid {...{ items, keyOf, render, min, gap, rows }} />
      </View>
    );
  }
  const step = width + gap;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.row, { gap }]}
      snapToInterval={onScroll ? step : undefined}
      decelerationRate={onScroll ? 'fast' : 'normal'}
      scrollEventThrottle={32}
      onScroll={
        onScroll &&
        ((event: NativeSyntheticEvent<NativeScrollEvent>) => {
          const { contentOffset, contentSize, layoutMeasurement } =
            event.nativeEvent;
          const isAtEnd =
            contentOffset.x + layoutMeasurement.width >= contentSize.width - 8;
          onScroll(
            isAtEnd ? items.length - 1 : Math.round(contentOffset.x / step),
          );
        })
      }
    >
      {items.map((item, index) => (
        <View key={keyOf(item)} style={{ width }}>
          {render(item, index)}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  wide: { paddingHorizontal: space.l },
  row: { paddingHorizontal: space.l, paddingVertical: 2 },
});
