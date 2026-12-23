import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { tick } from '@/lib/haptics';
import { colors, TOUCH } from '@/theme';
import { Rail } from './Rail';
import { Text } from './Text';

interface Props<T extends string> {
  tabs: { id: T; label: string }[];
  selected: T;
  onSelect: (id: T) => void;
}

export function RailTabs<T extends string>({
  tabs,
  selected,
  onSelect,
}: Props<T>) {
  const [width, setWidth] = useState(0);
  const index = tabs.findIndex((tab) => tab.id === selected);
  const tabWidth = width / tabs.length;
  const position = useSharedValue(index);

  useEffect(() => {
    position.value = withTiming(index, {
      duration: 220,
      reduceMotion: ReduceMotion.System,
    });
  }, [index, position]);

  const marker = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * tabWidth }],
  }));

  return (
    <Rail>
      <View
        accessibilityRole="tablist"
        style={styles.tabs}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        <Animated.View style={[styles.marker, { width: tabWidth }, marker]} />
        {tabs.map((tab) => (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            aria-selected={tab.id === selected}
            style={styles.tab}
            onPress={() => {
              if (tab.id === selected) return;
              tick();
              onSelect(tab.id);
            }}
          >
            <Text
              variant="strong"
              color={tab.id === selected ? 'ink' : 'onRail'}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Rail>
  );
}

const styles = StyleSheet.create({
  tabs: { flex: 1, flexDirection: 'row' },
  marker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 6,
    backgroundColor: colors.tag,
  },
  tab: {
    flex: 1,
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
