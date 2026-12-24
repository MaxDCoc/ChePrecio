import { StyleSheet, View } from 'react-native';
import { radius, space, useColors } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

// Algo que hay que saber antes de creerle al número
export function Notice({ children }: { children: string }) {
  const colors = useColors();
  return (
    <View style={[styles.notice, { backgroundColor: colors.fairSoft }]}>
      <Icon name="information-outline" size={20} color="fair" />
      <Text variant="small" color="fair" style={styles.text}>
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
    borderRadius: radius.m,
  },
  text: { flex: 1 },
});
