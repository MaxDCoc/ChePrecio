import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { goBack, Page } from '@/components/Page';
import { StepsFooter } from '@/components/StepsFooter';
import { Text } from '@/components/Text';
import {
  CheapestStep,
  LastingStep,
  PayStep,
  PlaceStep,
} from '@/components/TutorialSteps';
import { answerTutorial } from '@/hooks/useTutorial';
import { success } from '@/lib/haptics';
import { space } from '@/theme';

const STEPS = [
  {
    title: '¿Dónde está más barato?',
    detail: 'La misma yerba, en tres lugares. Tocá dónde la comprarías.',
    Game: CheapestStep,
  },
  {
    title: '¿Cuál te conviene?',
    detail: 'Dos licuadoras. Tocá la que te sale menos por año de uso.',
    Game: LastingStep,
  },
  {
    title: '¿Con qué pagás?',
    detail: 'Prendé lo que tengas y mirá qué pasa con el precio.',
    Game: PayStep,
  },
  {
    title: '¿Dónde comprás?',
    detail:
      'Con tu barrio, los precios son los de los locales que te quedan cerca.',
    Game: PlaceStep,
  },
];

// Cómo se usa la app, en cuatro juegos cortos. Se puede salir cuando se quiera.
export default function TutorialScreen() {
  const isCalm = useReducedMotion();
  const [step, setStep] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  useEffect(answerTutorial, []);

  const { title, detail, Game } = STEPS[step];
  const isLast = step === STEPS.length - 1;
  return (
    <Page
      isTab
      isNarrow
      // Cada paso empieza desde arriba
      key={step}
      title={title}
      action={{ icon: 'close', label: 'Salir del tutorial', onPress: goBack }}
      footer={
        <StepsFooter
          count={STEPS.length}
          step={step}
          label={isLast ? 'Empezar a usarla' : isSolved ? 'Seguir' : 'Saltear'}
          isDone={isSolved || isLast}
          onNext={() => {
            if (isLast) {
              success();
              return goBack();
            }
            setIsSolved(false);
            setStep(step + 1);
          }}
        />
      }
    >
      <Animated.View
        style={[
          styles.content,
          !isCalm && {
            animationName: ENTER,
            animationDuration: 280,
            animationTimingFunction: 'ease-out',
          },
        ]}
      >
        <Text color="soft">{detail}</Text>
        <View>
          <Game onSolved={() => setIsSolved(true)} />
        </View>
      </Animated.View>
    </Page>
  );
}

const ENTER = {
  from: { opacity: 0, transform: [{ translateX: 36 }] },
  to: { opacity: 1, transform: [{ translateX: 0 }] },
} as const;

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: 0, gap: space.l },
});
