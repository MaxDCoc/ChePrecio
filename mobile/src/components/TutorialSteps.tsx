import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import { usePlace } from '@/hooks/usePlace';
import { useHasPhotos } from '@/hooks/usePhotoMatch';
import { formatMoney } from '@/lib/format';
import { stamp, success, tick } from '@/lib/haptics';
import { fonts, radius, space, themed, useColors } from '@/theme';
import { Button } from './Button';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { MenuRow } from './MenuRow';
import { Press } from './Press';
import { PriceTag } from './PriceTag';
import { Switch } from './Switch';
import { Text } from './Text';

interface StepProps {
  onSolved: () => void;
}

const SHOPS: {
  id: string;
  name: string;
  where: string;
  icon: IconName;
  cents: number;
}[] = [
  {
    id: 'usual',
    name: 'El súper de siempre',
    where: 'a 200 m',
    icon: 'cart-outline',
    cents: 520_000,
  },
  {
    id: 'corner',
    name: 'El almacén de la otra cuadra',
    where: 'a 300 m',
    icon: 'storefront-outline',
    cents: 430_000,
  },
  {
    id: 'online',
    name: 'Una tienda online',
    where: 'te la mandan',
    icon: 'truck-outline',
    cents: 490_000,
  },
];
const CHEAPEST = 'corner';

// Barato: el mismo producto, en varios lugares
export function CheapestStep({ onSolved }: StepProps) {
  const hasPhotos = useHasPhotos();
  const { picked, misses, isSolved, pick } = usePick(CHEAPEST, onSolved);
  return (
    <View style={base.step}>
      {SHOPS.map(({ id, name, where, icon, cents }) => (
        <Choice
          key={id}
          label={`${name}, ${where}: ${formatMoney(cents)}`}
          look={lookOf(id, picked, CHEAPEST)}
          misses={picked === id && !isSolved ? misses : 0}
          isDisabled={isSolved}
          onPress={() => pick(id)}
        >
          <View style={base.shop}>
            <Icon name={icon} size={28} />
            <View style={base.text}>
              <Text variant="strong">{name}</Text>
              <Text variant="small">{where}</Text>
            </View>
            {isSolved && id === CHEAPEST ? (
              <PriceTag cents={cents} size={24} animated />
            ) : (
              <Text variant="price">{formatMoney(cents)}</Text>
            )}
          </View>
        </Choice>
      ))}
      <Feedback
        isSolved={isSolved}
        hint={picked && 'Casi. Hay un lugar donde sale menos.'}
        title={`Te ahorraste ${formatMoney(90_000)} por una cuadra`}
      >
        Eso hace <Bold>Barato</Bold>: buscás algo una sola vez y te ordena los
        precios de cerca y online. Podés escribirlo
        {hasPhotos
          ? ', leer el código de barras o sacarle una foto.'
          : ' o leer el código de barras.'}
      </Feedback>
    </View>
  );
}

const BLENDERS = [
  { id: 'short', cents: 4_000_000, years: 2 },
  { id: 'long', cents: 6_000_000, years: 6 },
];
const LASTING = 'long';
const MAX_YEARS = 6;

// Para rato: el precio, dividido por lo que dura
export function LastingStep({ onSolved }: StepProps) {
  const colors = useColors();
  const isCalm = useReducedMotion();
  const { picked, misses, isSolved, pick } = usePick(LASTING, onSolved);
  return (
    <View style={base.step}>
      <View style={base.pair}>
        {BLENDERS.map(({ id, cents, years }) => (
          <Choice
            key={id}
            label={`${formatMoney(cents)}, dura ${years} años`}
            look={lookOf(id, picked, LASTING)}
            misses={picked === id && !isSolved ? misses : 0}
            isDisabled={isSolved}
            isHalf
            onPress={() => pick(id)}
          >
            <Icon name="blender-outline" size={44} />
            <Text variant="price">{formatMoney(cents)}</Text>
            <View style={base.bars}>
              {Array.from({ length: MAX_YEARS }, (_, i) => (
                <Animated.View
                  key={i}
                  style={[
                    base.bar,
                    {
                      backgroundColor: i < years ? colors.sun : colors.line,
                    },
                    picked !== null &&
                      i < years &&
                      !isCalm && {
                        animationName: LIGHT,
                        animationDuration: 240,
                        animationDelay: i * 90,
                        animationFillMode: 'both',
                      },
                  ]}
                />
              ))}
            </View>
            <Text variant="small">Dura {years} años</Text>
            {/* La cuenta aparece al elegir: antes, es la pregunta */}
            <Text
              variant="strong"
              color={picked === null ? 'soft' : id === LASTING ? 'good' : 'bad'}
              style={base.perYear}
            >
              {picked === null
                ? '¿Por año?'
                : `${formatMoney(cents / years)} por año`}
            </Text>
          </Choice>
        ))}
      </View>
      <Feedback
        isSolved={isSolved}
        hint={
          picked &&
          'Hoy sale menos, pero a los dos años comprás otra. ¿Y la de al lado?'
        }
        title="Sale más hoy y la mitad por año"
      >
        Eso hace <Bold>Para rato</Bold>: divide el precio por lo que dura o por
        lo que trae, y te dice cuál rinde más.
      </Feedback>
    </View>
  );
}

const PAYMENTS: {
  id: string;
  name: string;
  detail: string;
  icon: IconName;
  percent: number;
}[] = [
  {
    id: 'bank',
    name: 'La tarjeta de tu banco',
    detail: '15% menos',
    icon: 'credit-card-outline',
    percent: 15,
  },
  {
    id: 'wallet',
    name: 'Tu billetera del celular',
    detail: '30% menos',
    icon: 'cellphone',
    percent: 30,
  },
];
const FULL = 1_000_000;

// Las promos: el precio que paga cada uno
export function PayStep({ onSolved }: StepProps) {
  const [mine, setMine] = useState<string[]>([]);
  const [hasTried, setHasTried] = useState(false);
  // No se suman: vale la que más descuenta
  const best = PAYMENTS.filter(({ id }) => mine.includes(id)).sort(
    (a, b) => b.percent - a.percent,
  )[0];
  const cents = useCount(best ? (FULL * (100 - best.percent)) / 100 : FULL);
  return (
    <View style={base.step}>
      <Card style={base.pay}>
        <Text variant="small">Tu compra</Text>
        <View style={base.now}>
          <PriceTag cents={cents} size={42} />
          {best && <Text style={base.was}>{formatMoney(FULL)}</Text>}
        </View>
        <Text variant="small" color={best ? 'good' : 'soft'}>
          {best
            ? `Pagando con ${best.name.charAt(0).toLowerCase()}${best.name.slice(1)}`
            : 'Precio de lista'}
        </Text>
      </Card>
      <Card style={base.list}>
        {PAYMENTS.map(({ id, name, detail, icon }, i) => (
          <MenuRow
            key={id}
            isFirst={i === 0}
            icon={icon}
            title={name}
            detail={detail}
            isOn={mine.includes(id)}
            end={<Switch isOn={mine.includes(id)} />}
            onPress={() => {
              tick();
              setHasTried(true);
              onSolved();
              setMine(
                mine.includes(id)
                  ? mine.filter((one) => one !== id)
                  : [...mine, id],
              );
            }}
          />
        ))}
      </Card>
      <Feedback isSolved={hasTried} title="Cada uno paga distinto">
        Marcá tus tarjetas, billeteras y clubes una sola vez, y en cada producto
        te decimos cuánto pagás <Bold>vos</Bold>. Nunca te pedimos los números.
      </Feedback>
    </View>
  );
}

// Lo último ya es de verdad: elegir dónde compra
export function PlaceStep() {
  const { point, km } = usePlace();
  return (
    <View style={base.step}>
      <Card style={base.place}>
        <Icon name="map-marker-radius-outline" size={52} />
        <Text variant="heading" style={base.center}>
          {point ? `Hasta ${km} km de ${point.label}` : 'Todavía no elegiste'}
        </Text>
        <Text color="soft" style={base.center}>
          {point
            ? 'Ya está. Lo cambiás cuando quieras, desde el inicio.'
            : 'Sin ubicación te mostramos solo las tiendas online.'}
        </Text>
        <Button
          kind={point ? 'quiet' : 'primary'}
          icon="map-marker-outline"
          label={point ? 'Cambiarla' : 'Elegir dónde compro'}
          onPress={() => router.push('/ubicacion')}
        />
      </Card>
      <Feedback isSolved title="Y eso es todo">
        Tocá el corazón de un producto y te avisamos cuando baje. Con el carrito
        armás tu lista y te decimos dónde sale menos entera.
      </Feedback>
    </View>
  );
}

// Elegir una de varias, hasta acertar
function usePick(right: string, onSolved: () => void) {
  const [picked, setPicked] = useState<string | null>(null);
  const [misses, setMisses] = useState(0);
  const pick = (id: string) => {
    setPicked(id);
    if (id === right) {
      success();
      onSolved();
    } else {
      stamp();
      setMisses(misses + 1);
    }
  };
  return { picked, misses, isSolved: picked === right, pick };
}

type Look = 'idle' | 'right' | 'wrong';

const lookOf = (id: string, picked: string | null, right: string): Look =>
  picked !== id ? 'idle' : id === right ? 'right' : 'wrong';

function Choice({
  label,
  look,
  misses,
  isDisabled,
  isHalf,
  onPress,
  children,
}: {
  label: string;
  look: Look;
  // Cuántas veces se erró: con cada una, vuelve a temblar
  misses: number;
  isDisabled: boolean;
  // Van dos por renglón
  isHalf?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const styles = useStyles();
  const isCalm = useReducedMotion();
  return (
    <Press
      accessibilityLabel={label}
      disabled={isDisabled}
      style={isHalf && base.half}
      onPress={onPress}
    >
      <Animated.View
        key={misses}
        style={[
          styles.choice,
          styles[look],
          isHalf && base.tall,
          !isCalm &&
            misses > 0 && { animationName: SHAKE, animationDuration: 320 },
        ]}
      >
        {children}
      </Animated.View>
    </Press>
  );
}

// Una pista si se erró, y lo que hay que saber cuando sale
function Feedback({
  isSolved,
  hint,
  title,
  children,
}: {
  isSolved: boolean;
  hint?: string | null;
  title: string;
  children: ReactNode;
}) {
  const styles = useStyles();
  const isCalm = useReducedMotion();
  return (
    <View accessibilityLiveRegion="polite">
      {isSolved ? (
        <Animated.View
          style={[
            styles.learned,
            !isCalm && {
              animationName: POP,
              animationDuration: 380,
              animationTimingFunction: cubicBezier(0.3, 1.4, 0.5, 1),
            },
          ]}
        >
          <Text variant="heading" color="good">
            {title}
          </Text>
          <Text>{children}</Text>
        </Animated.View>
      ) : (
        <Text color={hint ? 'bad' : 'soft'}>
          {hint ?? 'Los precios son de ejemplo.'}
        </Text>
      )}
    </View>
  );
}

const Bold = ({ children }: { children: string }) => (
  <Text style={base.bold}>{children}</Text>
);

// El precio baja a la vista, de a saltos
function useCount(target: number): number {
  const isCalm = useReducedMotion();
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (value === target) return;
    const left = target - value;
    const next =
      isCalm || Math.abs(left) <= 20_000
        ? target
        : Math.round((value + left * 0.28) / 10_000) * 10_000;
    const timer = setTimeout(() => setValue(next), isCalm ? 0 : 32);
    return () => clearTimeout(timer);
  }, [value, target, isCalm]);
  return value;
}

const SHAKE = {
  '0%': { transform: [{ translateX: 0 }] },
  '20%': { transform: [{ translateX: -9 }] },
  '45%': { transform: [{ translateX: 7 }] },
  '70%': { transform: [{ translateX: -4 }] },
  '100%': { transform: [{ translateX: 0 }] },
} as const;
const POP = {
  from: { opacity: 0, transform: [{ translateY: 18 }, { scale: 0.94 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
} as const;
const LIGHT = {
  from: { opacity: 0.2, transform: [{ scaleY: 0.4 }] },
  to: { opacity: 1, transform: [{ scaleY: 1 }] },
} as const;

const base = StyleSheet.create({
  step: { gap: space.m },
  shop: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1 },
  pair: { flexDirection: 'row', gap: space.m },
  half: { flex: 1 },
  tall: { flex: 1, alignItems: 'center', gap: space.s },
  bars: { flexDirection: 'row', gap: 4, height: 30, alignSelf: 'stretch' },
  bar: { flex: 1, borderRadius: 3, transformOrigin: 'bottom' },
  perYear: { textAlign: 'center' },
  pay: { gap: space.s },
  now: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space.m,
  },
  was: { textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] },
  list: { paddingVertical: space.xs },
  place: { alignItems: 'center', gap: space.m, padding: space.xl },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.textBold },
});

const useStyles = themed((colors) => ({
  choice: {
    padding: space.l,
    borderRadius: radius.l,
    borderWidth: 2,
    backgroundColor: colors.card,
  },
  idle: { borderColor: colors.line },
  right: { borderColor: colors.good },
  wrong: { borderColor: colors.bad },
  learned: {
    gap: space.s,
    padding: space.l,
    borderRadius: radius.l,
    backgroundColor: colors.goodSoft,
  },
}));
