import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { InterestPicker } from '@/components/InterestPicker';
import { Page } from '@/components/Page';
import { PaymentPicker } from '@/components/PaymentPicker';
import { StepsFooter } from '@/components/StepsFooter';
import { Text } from '@/components/Text';
import { useInterests } from '@/hooks/useInterests';
import { useMyPayments } from '@/hooks/usePayments';
import { success } from '@/lib/haptics';
import { space } from '@/theme';

// Los primeros pasos de una cuenta nueva. Se pueden saltear.
export default function WelcomeScreen() {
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
        <StepsFooter
          count={steps.length}
          step={step}
          label={hasChosen ? (isLast ? 'Listo' : 'Seguir') : 'Ahora no'}
          isDone={hasChosen}
          onNext={() => {
            if (!isLast) return setStep(step + 1);
            success();
            router.replace('/');
          }}
        />
      }
    >
      <View style={styles.content}>
        <Text color="soft">{detail}</Text>
        {picker}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: 0, gap: space.l },
});
