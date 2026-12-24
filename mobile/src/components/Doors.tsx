import { type Href, router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import { formatMoney } from '@/lib/format';
import { radius, space, themed, useIsWide, useTheme } from '@/theme';
import { Fabric } from '@/theme/Fabric';
import { Press } from './Press';
import { Text } from './Text';

const YEARS = 11;
// Las animaciones de las puertas corren una sola vez por visita
let hasPlayed = false;

interface Props {
  // Un ejemplo de verdad: la oferta más grande de hoy
  example?: { cents: number; wasCents: number };
  // Espera a que se vean: si no, la animación se pierde
  isVisible: boolean;
  // En la vista previa de un tema ya aparecen terminadas
  isStill?: boolean;
}

// Los dos caminos de la app
export function Doors({ example, isVisible, isStill = false }: Props) {
  const isCalm = useReducedMotion();
  const isWide = useIsWide() && !isStill;
  const { colors } = useTheme();
  const styles = useStyles();
  const [stage, setStage] = useState<'wait' | 'play' | 'done'>(
    hasPlayed || isCalm || isStill ? 'done' : 'wait',
  );
  const [years, setYears] = useState(stage === 'done' ? YEARS : 1);

  useEffect(() => {
    if (stage === 'wait' && isVisible && example) {
      hasPlayed = true;
      setStage('play');
    }
  }, [stage, isVisible, example]);

  useEffect(() => {
    if (stage !== 'play') return;
    let year = 1;
    let timer = setTimeout(function next() {
      year += 1;
      setYears(year);
      if (year < YEARS) timer = setTimeout(next, 90);
    }, 1150);
    return () => clearTimeout(timer);
  }, [stage]);

  const isWaiting = stage === 'wait';
  const isPlaying = stage === 'play';
  return (
    <View style={base.doors}>
      <Door
        title="Barato"
        text="Dónde está al mejor precio, hoy y cerca tuyo"
        href="/buscar"
        isWide={isWide}
        style={styles.cheap}
        color="onSun"
      >
        <View style={base.old}>
          <Text style={base.oldPrice} color="onSun">
            {example ? formatMoney(example.wasCents) : ' '}
          </Text>
          <Animated.View
            style={[
              base.slash,
              { backgroundColor: colors.onSun },
              isWaiting && { opacity: 0 },
              isPlaying && {
                animationName: SLASH,
                animationDuration: 400,
                animationDelay: 350,
                animationFillMode: 'both',
                animationTimingFunction: cubicBezier(0.7, 0, 0.2, 1),
              },
            ]}
          />
        </View>
        <Animated.View
          style={[
            base.origin,
            isWaiting && { opacity: 0 },
            isPlaying && {
              animationName: POP,
              animationDuration: 500,
              animationDelay: 700,
              animationFillMode: 'both',
              animationTimingFunction: cubicBezier(0.3, 1.5, 0.5, 1),
            },
          ]}
        >
          <Text
            style={base.newPrice}
            color="onSun"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {example ? formatMoney(example.cents) : ' '}
          </Text>
        </Animated.View>
      </Door>
      <Door
        title="Para rato"
        text="Cuál rinde y dura más por lo que pagás"
        href="/categorias"
        isWide={isWide}
        style={styles.lasting}
        color="onDoor"
        hasFabric
      >
        <Text style={base.years} color="onDoor">
          {years} {years === 1 ? 'año' : 'años'}
        </Text>
        <View style={base.bars}>
          {Array.from({ length: YEARS }, (_, i) => (
            <Animated.View
              key={i}
              style={[
                base.bar,
                { backgroundColor: colors.doorBar },
                isWaiting && { opacity: 0.22 },
                isPlaying && {
                  animationName: LIGHT,
                  animationDuration: 220,
                  animationDelay: 1150 + i * 90,
                  animationFillMode: 'both',
                },
              ]}
            />
          ))}
        </View>
      </Door>
    </View>
  );
}

const SLASH = {
  from: { transform: [{ scaleX: 0 }] },
  to: { transform: [{ scaleX: 1 }] },
} as const;
const POP = {
  from: { opacity: 0, transform: [{ scale: 0.4 }] },
  to: { opacity: 1, transform: [{ scale: 1 }] },
} as const;
const LIGHT = {
  '0%': { opacity: 0.22, transform: [{ scaleY: 0.6 }] },
  '60%': { opacity: 1, transform: [{ scaleY: 1.12 }] },
  '100%': { opacity: 1, transform: [{ scaleY: 1 }] },
} as const;

interface DoorProps {
  title: string;
  text: string;
  href: Href;
  isWide: boolean;
  style: object;
  color: 'onSun' | 'onDoor';
  hasFabric?: boolean;
  children: ReactNode;
}

function Door({
  title,
  text,
  href,
  isWide,
  style,
  color,
  hasFabric,
  children,
}: DoorProps) {
  const { key } = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${text}`}
      style={[base.door, style]}
      onPress={() => router.navigate(href)}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      {hasFabric && <Fabric theme={key} part="door" {...size} />}
      <Text
        variant="title"
        color={color}
        style={isWide && { fontSize: 42, lineHeight: 46 }}
      >
        {title}
      </Text>
      {/* Es un ejemplo dibujado: el nombre y el texto ya lo explican */}
      <View
        style={base.example}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        {children}
      </View>
      <Text variant="small" color={color} style={isWide && base.wideText}>
        {text}
      </Text>
    </Press>
  );
}

const base = StyleSheet.create({
  doors: {
    flexDirection: 'row',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingTop: 18,
  },
  door: {
    flex: 1,
    gap: space.s,
    overflow: 'hidden',
    padding: 14,
    paddingBottom: space.l,
    borderRadius: radius.l + 2,
  },
  // Las dos puertas miden lo mismo, aunque muestren cosas distintas
  example: { minHeight: 82, justifyContent: 'center' },
  old: { alignSelf: 'flex-start' },
  oldPrice: {
    fontFamily: 'ChangaOne_400Regular',
    fontSize: 22,
    lineHeight: 28,
    opacity: 0.8,
  },
  slash: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: 13,
    height: 3,
    transformOrigin: 'left',
  },
  origin: { transformOrigin: 'left' },
  newPrice: {
    fontFamily: 'ChangaOne_400Regular',
    fontSize: 37,
    lineHeight: 44,
  },
  years: {
    fontFamily: 'ChangaOne_400Regular',
    fontSize: 29,
    lineHeight: 34,
    marginBottom: 6,
  },
  bars: { flexDirection: 'row', gap: 4, height: 38, maxWidth: 260 },
  bar: { flex: 1, borderRadius: 3, transformOrigin: 'bottom' },
  wideText: { fontSize: 16, lineHeight: 22, maxWidth: 300 },
});

const useStyles = themed((colors) => ({
  cheap: { backgroundColor: colors.sun },
  lasting: {
    backgroundColor: colors.door,
    borderWidth: 2,
    borderColor:
      colors.doorLine === 'transparent' ? colors.door : colors.doorLine,
  },
}));
