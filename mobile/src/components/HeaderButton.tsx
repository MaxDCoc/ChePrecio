import { StyleSheet, View } from 'react-native';
import { type Colors, fonts, TOUCH, useColors } from '@/theme';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

interface Props {
  icon: IconName;
  label: string;
  onPress: () => void;
  // El globito con la cantidad
  count?: number;
  color?: keyof Colors;
}

// Un botón de solo ícono, con su nombre para quien no lo ve
export function HeaderButton({
  icon,
  label,
  onPress,
  count = 0,
  color = 'ink',
}: Props) {
  const colors = useColors();
  return (
    <Press
      accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
      depth={0.9}
      style={styles.button}
      onPress={onPress}
    >
      <Icon name={icon} size={26} color={color} />
      {count > 0 && (
        <View style={[styles.count, { backgroundColor: colors.sun }]}>
          <Text
            maxFontSizeMultiplier={1}
            style={[styles.number, { color: colors.onSun }]}
          >
            {count > 99 ? '99+' : count}
          </Text>
        </View>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  button: {
    width: TOUCH,
    height: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 5,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontFamily: fonts.textBold, fontSize: 11.5, lineHeight: 14 },
});
