import { StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

// Algo que hay que saber antes de creerle al número
export function Notice({ children }: { children: string }) {
  return (
    <View style={styles.notice}>
      <Icon name="information-outline" size={20} color="onNotice" />
      <Text variant="small" color="onNotice" style={styles.text}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: space.s,
    padding: space.m,
    borderRadius: 6,
    backgroundColor: colors.notice,
  },
  text: { flex: 1 },
});
