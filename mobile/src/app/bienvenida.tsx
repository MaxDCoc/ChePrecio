import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { InterestPicker } from '@/components/InterestPicker';
import { Page } from '@/components/Page';
import { PaymentPicker } from '@/components/PaymentPicker';
import { Text } from '@/components/Text';
import { useInterests } from '@/hooks/useInterests';
import { useMyPayments } from '@/hooks/usePayments';
import { success } from '@/lib/haptics';
import { MAX_WIDTH, radius, space, themed } from '@/theme';

// Los primeros pasos de una cuenta nueva. Se pueden saltear.
export default function WelcomeScreen() {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const interests = useInterests();
  const payments = useMyPayments();
  const [step, setStep] = useState(0);
  const steps = [
    {
      title: '¿Qué querés ver?',
      detail: 'Las ofertas de lo que marques aparecen primero.',
      picker: <InterestPicker />,
      hasChosen: interests.length > 0,
    },
    {
      title: 'Tus tarjetas y clubes',
      detail:
        'Marcá los que tenés y te decimos cuánto pagás vos. Nunca te pedimos números de tarjeta.',
      picker: <PaymentPicker />,
      hasChosen: payments.size > 0,
    },
  ];
  const { title, detail, picker, hasChosen } = steps[step];
  const isLast = step === steps.length - 1;
  return (
    <Page
      isTab
      isNarrow
      // Cada paso empieza desde arriba
      key={step}
      title={title}
      footer={
        <View
          style={[styles.footer, { paddingBottom: Math.max(bottom, space.m) }]}
        >
          <View style={base.actions}>
            <View
              style={base.dots}
              accessible
              accessibilityLabel={`Paso ${step + 1} de ${steps.length}`}
            >
              {steps.map((one, i) => (
                <View
                  key={one.title}
                  style={[styles.dot, i <= step && styles.dotOn]}
                />
              ))}
            </View>
            <View style={base.button}>
              <Button
                kind={hasChosen ? 'primary' : 'quiet'}
                label={hasChosen ? (isLast ? 'Listo' : 'Seguir') : 'Ahora no'}
                onPress={() => {
                  if (!isLast) return setStep(step + 1);
                  success();
                  router.replace('/');
                }}
              />
            </View>
          </View>
        </View>
      }
    >
      <View style={base.content}>
        <Text color="soft">{detail}</Text>
        {picker}
      </View>
    </Page>
  );
}

const base = StyleSheet.create({
  content: { padding: space.l, paddingTop: 0, gap: space.l },
  actions: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.l,
  },
  dots: { flexDirection: 'row', gap: 6 },
  button: { flex: 1 },
});

const useStyles = themed((colors) => ({
  footer: {
    paddingHorizontal: space.l,
    paddingTop: space.m,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  dot: {
    width: 26,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.line,
  },
  dotOn: { backgroundColor: colors.ink },
}));
