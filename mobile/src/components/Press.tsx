import { useState } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface Props extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  // Cuánto se hunde: menos en lo grande, más en lo chico
  depth?: number;
}

// Todo lo que se toca se hunde un poco, como un botón de verdad
export function Press({
  style,
  depth = 0.97,
  onPressIn,
  onPressOut,
  ...props
}: Props) {
  const [isPressed, setIsPressed] = useState(false);
  const isCalm = useReducedMotion();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...props}
      onPressIn={(event) => {
        setIsPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        setIsPressed(false);
        onPressOut?.(event);
      }}
      style={[
        style,
        isCalm
          ? isPressed && { opacity: 0.7 }
          : {
              transform: [{ scale: isPressed ? depth : 1 }],
              transitionProperty: 'transform',
              transitionDuration: 150,
              transitionTimingFunction: 'ease-out',
            },
      ]}
    />
  );
}
