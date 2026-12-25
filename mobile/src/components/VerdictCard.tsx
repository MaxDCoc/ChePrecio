import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier,
  useReducedMotion,
} from 'react-native-reanimated';
import { formatMoney } from '@/lib/format';
import type { Alternative, Level, Reason, Verdict } from '@/lib/verdict';
import { type Colors, fonts, radius, space, useColors } from '@/theme';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { ProductImage } from './ProductImage';
import { Text } from './Text';

const LOOK: Record<
  Level,
  { icon: IconName; color: keyof Colors; soft: keyof Colors }
> = {
  good: { icon: 'thumb-up', color: 'good', soft: 'goodSoft' },
  fair: { icon: 'equal', color: 'fair', soft: 'fairSoft' },
  bad: { icon: 'thumb-down', color: 'bad', soft: 'badSoft' },
};
const REASON_ICONS: Record<Reason['level'], IconName> = {
  good: 'check-bold',
  fair: 'equal',
  bad: 'close-thick',
  info: 'information-outline',
};

// ¿Me conviene? Una sola respuesta, la cuenta que la explica y dónde cae entre
// barato y caro.
export function VerdictCard({ verdict }: { verdict: Verdict }) {
  const colors = useColors();
  const { level, title, summary, equation, position, bounds, typical } =
    verdict;
  const look = LOOK[level];
  const partSize = equation ? sizeOf(equation) : 0;
  return (
    <Card style={styles.card}>
      <View style={[styles.answer, { backgroundColor: colors[look.soft] }]}>
        <View style={[styles.badge, { backgroundColor: colors[look.color] }]}>
          <Icon name={look.icon} size={26} color="card" />
        </View>
        <View style={styles.text}>
          <Text variant="title" color={look.color} accessibilityRole="header">
            {title}
          </Text>
          <Text color={look.color} style={styles.summary}>
            {summary}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        {equation && (
          <View
            style={styles.equation}
            accessible
            accessibilityLabel={`Sale ${equation.price}, ${equation.divider.label.toLowerCase()} ${equation.divider.value}: son ${equation.result} ${equation.per}`}
          >
            <Part label="Sale" value={equation.price} size={partSize} />
            <Text variant="heading" color="soft">
              ÷
            </Text>
            <Part {...equation.divider} size={partSize} />
            <Text variant="heading" color="soft">
              =
            </Text>
            <Part
              label={equation.per}
              value={equation.result}
              size={partSize}
              isResult
            />
          </View>
        )}
        <Meter
          // Con otra clave, la aguja vuelve a correr si cambia el precio
          key={position.toFixed(2)}
          position={position}
          bounds={bounds}
          color={look.color}
          typical={typical}
        />
        <View style={styles.reasons}>
          {verdict.reasons.map((reason) => (
            <View key={reason.text} style={styles.reason}>
              <Icon
                name={REASON_ICONS[reason.level]}
                size={19}
                color={
                  reason.level === 'info' ? 'soft' : LOOK[reason.level].color
                }
              />
              <Text
                variant="small"
                color={reason.level === 'info' ? 'soft' : 'ink'}
                style={styles.reasonText}
              >
                {reason.text}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

// Si hay uno que rinde bastante más, se ofrece acá mismo
export function BetterChoice({ alternative }: { alternative: Alternative }) {
  const colors = useColors();
  const { id, name, imageUrl, cents, title } = alternative;
  return (
    <Press
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${name}, desde ${formatMoney(cents)}`}
      depth={0.985}
      style={[styles.better, { backgroundColor: colors.goodSoft }]}
      onPress={() =>
        router.push({ pathname: '/producto/[id]', params: { id } })
      }
    >
      <ProductImage url={imageUrl} size={64} />
      <View style={styles.text}>
        <Text variant="small" color="good" style={styles.bold}>
          {title}
        </Text>
        <Text variant="strong" numberOfLines={2}>
          {name}
        </Text>
        <Text variant="small" color="ink">
          Desde {formatMoney(cents)}
        </Text>
      </View>
      <Icon name="chevron-right" color="good" />
    </Press>
  );
}

// La cuenta entra siempre en un renglón: si los números son largos, se achica
function sizeOf({ price, divider, result }: NonNullable<Verdict['equation']>) {
  const letters = price.length + divider.value.length + result.length;
  if (letters <= 20) return 21;
  if (letters <= 24) return 18.5;
  return letters <= 28 ? 16 : 13;
}

function Part({
  label,
  value,
  size,
  isResult,
}: {
  label: string;
  value: string;
  size: number;
  isResult?: boolean;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.part,
        isResult && [styles.result, { backgroundColor: colors.sun }],
      ]}
    >
      <Text
        variant="price"
        color={isResult ? 'onSun' : 'ink'}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.15}
        style={{ fontSize: size, lineHeight: size * 1.25 }}
      >
        {value}
      </Text>
      <Text
        variant="small"
        color={isResult ? 'onSun' : 'soft'}
        numberOfLines={1}
        maxFontSizeMultiplier={1.15}
      >
        {label}
      </Text>
    </View>
  );
}

// De barato a caro, con lo normal en el medio
function Meter({
  position,
  bounds: [cheap, expensive],
  color,
  typical,
}: {
  position: number;
  bounds: [number, number];
  color: keyof Colors;
  typical: string | null;
}) {
  const colors = useColors();
  const isCalm = useReducedMotion();
  // La aguja no toca los bordes
  const left = `${4 + position * 92}%` as const;
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants">
      <View style={styles.track}>
        <Zone share={cheap} color="goodSoft" />
        <Zone share={expensive - cheap} color="fairSoft" />
        <Zone share={1 - expensive} color="badSoft" />
        <Animated.View
          style={[
            styles.needle,
            { left, backgroundColor: colors[color], borderColor: colors.card },
            !isCalm && {
              animationName: { from: { left: '50%' }, to: { left } },
              animationDuration: 700,
              animationTimingFunction: cubicBezier(0.3, 1.3, 0.4, 1),
            },
          ]}
        />
      </View>
      <View style={styles.labels}>
        <Text variant="small">Barato</Text>
        {typical && (
          <Text variant="small" style={styles.typical} numberOfLines={2}>
            Lo normal: {typical}
          </Text>
        )}
        <Text variant="small">Caro</Text>
      </View>
    </View>
  );
}

function Zone({ share, color }: { share: number; color: keyof Colors }) {
  const colors = useColors();
  return (
    <View
      style={[styles.zone, { flex: share, backgroundColor: colors[color] }]}
    />
  );
}

const styles = StyleSheet.create({
  card: { padding: 0 },
  answer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: space.l,
  },
  badge: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  bold: { fontFamily: fonts.textBold },
  better: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    padding: space.m,
    borderRadius: radius.l,
  },
  summary: { fontSize: 15.5, lineHeight: 20 },
  body: { padding: space.l, gap: space.l },
  equation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  part: { flexShrink: 1, alignItems: 'center', gap: 1 },
  result: {
    flexShrink: 0,
    maxWidth: '46%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.m,
  },
  track: { flexDirection: 'row', gap: 3, height: 14, marginTop: 5 },
  zone: { borderRadius: 7 },
  needle: {
    position: 'absolute',
    top: -5,
    width: 24,
    height: 24,
    marginLeft: -12,
    borderRadius: 12,
    borderWidth: 4,
  },
  labels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space.s,
    marginTop: space.s,
  },
  typical: { flexShrink: 1, textAlign: 'center' },
  reasons: { gap: space.s },
  reason: { flexDirection: 'row', gap: space.s },
  reasonText: { flex: 1, fontSize: 15, lineHeight: 20 },
});
