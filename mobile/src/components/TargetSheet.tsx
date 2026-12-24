import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { type Favorite, setTarget } from '@/hooks/useFavorites';
import { readMoney } from '@/lib/alerts';
import { formatMoney, tidy } from '@/lib/format';
import { success } from '@/lib/haptics';
import { space } from '@/theme';
import { Button } from './Button';
import { FormField } from './FormField';
import { OptionList } from './OptionList';
import { Sheet } from './Sheet';
import { Text } from './Text';

const ANY = 'any';
const OTHER = 'other';
const PERCENTS = [10, 20, 30];

// Un precio que se dice fácil: $ 4.873 queda en $ 4.850
function roundDown(cents: number) {
  const step = cents >= 1_000_000 ? 10_000 : cents >= 100_000 ? 5000 : 1000;
  return Math.max(step, Math.floor(cents / step) * step);
}

// A qué precio hay que avisar
export function TargetSheet({
  favorite,
  cents,
  onClose,
}: {
  favorite: Favorite;
  // Lo que sale hoy
  cents: number;
  onClose: () => void;
}) {
  const saved = favorite.targetCents ?? null;
  const options = PERCENTS.map((percent) => ({
    percent,
    cents: roundDown((cents * (100 - percent)) / 100),
  }));
  const [choice, setChoice] = useState<string>(
    saved === null
      ? ANY
      : options.some((option) => option.cents === saved)
        ? String(saved)
        : OTHER,
  );
  const [text, setText] = useState(
    choice === OTHER && saved ? String(saved / 100) : '',
  );
  const other = readMoney(text);
  const target =
    choice === ANY ? null : choice === OTHER ? other : Number(choice);
  const isMissing = choice === OTHER && other === null;
  return (
    <Sheet
      title="¿Cuándo te avisamos?"
      onClose={onClose}
      footer={
        <View style={styles.button}>
          <Button
            label="Guardar"
            disabled={isMissing}
            onPress={() => {
              setTarget(favorite.id, target);
              success();
              onClose();
            }}
          />
        </View>
      }
    >
      <Text color="soft" style={styles.now}>
        {tidy(favorite.name)} hoy sale {formatMoney(cents)}.
      </Text>
      <OptionList
        options={[
          { id: ANY, label: 'Apenas baje' },
          ...options.map((option) => ({
            id: String(option.cents),
            label: `Cuando llegue a ${formatMoney(option.cents)}`,
          })),
          { id: OTHER, label: 'A otro precio' },
        ]}
        isSelected={(id) => id === choice}
        onToggle={setChoice}
      />
      {choice === OTHER && (
        <View style={styles.other}>
          <FormField
            autoFocus
            label="Avisame cuando llegue a"
            value={text}
            hint={
              other !== null && other >= cents
                ? 'Ya sale menos que eso.'
                : 'En pesos, sin centavos.'
            }
            inputMode="numeric"
            onChangeText={setText}
          />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  now: { paddingBottom: space.s },
  other: { paddingTop: space.s },
  button: { flex: 1 },
});
