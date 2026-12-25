import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { sendCode } from '@/account';
import { useSubmit } from '@/hooks/useSubmit';
import { isCode, readCode } from '@/lib/account';
import { space } from '@/theme';
import { Button } from './Button';
import { FormField } from './FormField';
import { Text } from './Text';

interface Props {
  email: string;
  type: 'email' | 'recovery';
  onCode: (code: string) => Promise<unknown>;
}

// El código que llega por mail
export function CodeStep({ email, type, onCode }: Props) {
  const [code, setCode] = useState('');
  const { isBusy, error, submit } = useSubmit();
  const resend = useSubmit();
  const [isSent, setIsSent] = useState(false);
  const send = () => {
    if (isCode(code)) void submit(() => onCode(code));
  };
  return (
    <View style={styles.step}>
      <Text color="soft">
        {type === 'recovery'
          ? 'Si hay una cuenta con ese mail, te llega un código a '
          : 'Te mandamos un código a '}
        <Text variant="strong">{email}</Text>. Si no lo ves, fijate en el correo
        no deseado.
      </Text>
      <FormField
        label="Código"
        value={code}
        error={error}
        inputMode="numeric"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus
        returnKeyType="done"
        onChangeText={(text) => setCode(readCode(text))}
        onSubmitEditing={send}
      />
      <Button
        label={isBusy ? 'Un segundo…' : 'Seguir'}
        disabled={isBusy || !isCode(code)}
        onPress={send}
      />
      <Button
        kind="quiet"
        label={isSent ? 'Te mandamos otro' : 'Mandame otro código'}
        disabled={resend.isBusy || isSent}
        onPress={() =>
          void resend.submit(async () => {
            await sendCode(email, type);
            setIsSent(true);
          })
        }
      />
      {resend.error && (
        <Text color="bad" accessibilityLiveRegion="polite">
          {resend.error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ step: { gap: space.l } });
