import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  withTiming,
} from 'react-native-reanimated';
import { themed } from '@/theme';

const TRAVEL = 20;

// El dibujo de un interruptor: lo que se toca es el renglón entero
export function Switch({ isOn }: { isOn: boolean }) {
  const styles = useStyles();
  const isCalm = useReducedMotion();
  const knob = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: withTiming(isOn ? TRAVEL : 0, {
          duration: isCalm ? 0 : 160,
        }),
      },
    ],
  }));
  return (
    <View style={[styles.track, isOn && styles.on]}>
      <Animated.View style={[styles.knob, isOn && styles.knobOn, knob]} />
    </View>
  );
}

const useStyles = themed((colors) => ({
  track: {
    width: 50,
    height: 30,
    padding: 3,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: colors.soft,
  },
  on: { backgroundColor: colors.sun, borderColor: colors.sun },
  knob: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.soft,
  },
  knobOn: { backgroundColor: colors.onSun },
}));
