import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MAX_WIDTH, radius, space, themed } from '@/theme';
import { Button } from './Button';

interface Props {
  count: number;
  step: number;
  label: string;
  // Ya hizo lo que se le pedía: el botón se destaca
  isDone: boolean;
  onNext: () => void;
}

// Lo que queda abajo cuando algo se hace de a pasos: por cuál va, y seguir
export function StepsFooter({ count, step, label, isDone, onNext }: Props) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.footer, { paddingBottom: Math.max(bottom, space.m) }]}>
      <View style={base.actions}>
        <View
          style={base.dots}
          accessible
          accessibilityLabel={`Paso ${step + 1} de ${count}`}
        >
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={[styles.dot, i <= step && styles.dotOn]} />
          ))}
        </View>
        <View style={base.button}>
          <Button
            kind={isDone ? 'primary' : 'quiet'}
            label={label}
            onPress={onNext}
          />
        </View>
      </View>
    </View>
  );
}

const base = StyleSheet.create({
  actions: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.l,
  },
  dots: { flexDirection: 'row', gap: 6 },
  button: { flex: 1 },
});

const useStyles = themed((colors) => ({
  footer: {
    paddingHorizontal: space.l,
    paddingTop: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  dot: {
    width: 26,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.line,
  },
  dotOn: { backgroundColor: colors.ink },
}));
