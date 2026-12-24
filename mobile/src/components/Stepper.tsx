import { StyleSheet, View } from 'react-native';
import { tick } from '@/lib/haptics';
import { radius, themed, TOUCH } from '@/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props {
  name: string;
  quantity: number;
  onChange: (change: 1 | -1) => void;
}

// Cuántos llevar. En uno, restar lo saca de la lista.
export function Stepper({ name, quantity, onChange }: Props) {
  const styles = useStyles();
  const change = (by: 1 | -1) => () => {
    tick();
    onChange(by);
  };
  return (
    <View style={styles.stepper}>
      <Press
        accessibilityLabel={
          quantity === 1 ? `Sacar ${name} de la lista` : `Uno menos de ${name}`
        }
        depth={0.88}
        style={base.button}
        onPress={change(-1)}
      >
        <Icon name={quantity === 1 ? 'trash-can-outline' : 'minus'} />
      </Press>
      <Text
        variant="price"
        style={base.number}
        accessibilityLiveRegion="polite"
      >
        {quantity}
      </Text>
      <Press
        accessibilityLabel={`Uno más de ${name}`}
        depth={0.88}
        style={base.button}
        onPress={change(1)}
      >
        <Icon name="plus" />
      </Press>
    </View>
  );
}

const base = StyleSheet.create({
  button: {
    width: TOUCH - 4,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { minWidth: 26, textAlign: 'center' },
});

const useStyles = themed((colors) => ({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.m,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
}));
