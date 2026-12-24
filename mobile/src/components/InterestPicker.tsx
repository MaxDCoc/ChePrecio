import { StyleSheet, View } from 'react-native';
import { toggleInterest, useInterests } from '@/hooks/useInterests';
import { DEPARTMENTS } from '@/lib/departments';
import { tick } from '@/lib/haptics';
import { fonts, radius, space, themed } from '@/theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

// Los rubros para marcar los que se quieren ver primero
export function InterestPicker() {
  const styles = useStyles();
  const chosen = useInterests();
  return (
    <View style={base.grid}>
      {DEPARTMENTS.map(({ id, name, icon }) => {
        const isOn = chosen.includes(id);
        const color = isOn ? 'onSun' : 'ink';
        return (
          <Press
            key={id}
            accessibilityRole="checkbox"
            accessibilityLabel={name}
            aria-checked={isOn}
            depth={0.95}
            style={[styles.tile, isOn && styles.on]}
            onPress={() => {
              tick();
              toggleInterest(id);
            }}
          >
            {isOn && (
              <View style={base.check}>
                <Icon name="check-circle" size={20} color="onSun" />
              </View>
            )}
            <Icon name={icon} size={32} color={color} />
            <Text
              variant="small"
              color={color}
              numberOfLines={2}
              style={base.name}
            >
              {name}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

const base = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s + 2 },
  check: { position: 'absolute', top: 7, right: 7 },
  name: { textAlign: 'center', fontFamily: fonts.textSemi },
});

const useStyles = themed((colors) => ({
  tile: {
    flexGrow: 1,
    flexBasis: 98,
    minHeight: 98,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: space.s,
    borderRadius: radius.l,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  on: { backgroundColor: colors.sun, borderColor: colors.sun },
}));
