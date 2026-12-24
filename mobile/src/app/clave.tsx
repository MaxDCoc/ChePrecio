import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { changePassword, confirmCode, sendCode, useAccount } from '@/account';
import { Button } from '@/components/Button';
import { CodeStep } from '@/components/CodeStep';
import { FormField } from '@/components/FormField';
import { Message } from '@/components/Message';
import { Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { useSubmit } from '@/hooks/useSubmit';
import { emailProblem, MIN_PASSWORD, passwordProblem } from '@/lib/account';
import { success } from '@/lib/haptics';
import { space } from '@/theme';

// Cambiar la contraseña: ya adentro, o con un código si no se la acuerda
export default function PasswordScreen() {
  const account = useAccount();
  const { mail = '' } = useLocalSearchParams<{ mail?: string }>();
  const [email, setEmail] = useState(mail);
  const [isSent, setIsSent] = useState(false);
  const [isDone, setIsDone] = useState(false);

  if (isDone) {
    return (
      <Page isNarrow title="Contraseña nueva">
        <Message
          icon="check-circle-outline"
          title="Listo, ya la cambiaste"
          detail="La próxima vez, ingresá con la nueva."
          action={{ label: 'Ir al inicio', onPress: () => router.replace('/') }}
        />
      </Page>
    );
  }
  return (
    <Page isNarrow title="Contraseña nueva">
      <View style={styles.content}>
        {account ? (
          <NewPassword onDone={() => setIsDone(true)} />
        ) : isSent ? (
          // Con el código queda adentro, y sigue la contraseña nueva
          <CodeStep
            email={email.trim()}
            type="recovery"
            onCode={(code) => confirmCode(email.trim(), code, 'recovery')}
          />
        ) : (
          <AskCode
            email={email}
            onEmail={setEmail}
            onSent={() => setIsSent(true)}
          />
        )}
      </View>
    </Page>
  );
}

function AskCode({
  email,
  onEmail,
  onSent,
}: {
  email: string;
  onEmail: (email: string) => void;
  onSent: () => void;
}) {
  const [isChecked, setIsChecked] = useState(false);
  const { isBusy, error, submit } = useSubmit();
  const send = () => {
    setIsChecked(true);
    if (emailProblem(email)) return;
    void submit(async () => {
      await sendCode(email.trim(), 'recovery');
      onSent();
    });
  };
  return (
    <>
      <Text color="soft">
        Decinos tu mail y te mandamos un código para elegir otra.
      </Text>
      <FormField
        label="Tu mail"
        value={email}
        error={error ?? (isChecked ? emailProblem(email) : null)}
        inputMode="email"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onChangeText={onEmail}
        onSubmitEditing={send}
      />
      <Button
        label={isBusy ? 'Un segundo…' : 'Mandame el código'}
        disabled={isBusy}
        onPress={send}
      />
    </>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [isChecked, setIsChecked] = useState(false);
  const { isBusy, error, submit } = useSubmit();
  const send = () => {
    setIsChecked(true);
    if (passwordProblem(password)) return;
    void submit(async () => {
      await changePassword(password);
      success();
      onDone();
    });
  };
  return (
    <>
      <FormField
        isPassword
        autoFocus
        label="Elegí la nueva"
        value={password}
        hint={`${MIN_PASSWORD} letras o números, o más.`}
        error={error ?? (isChecked ? passwordProblem(password) : null)}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onChangeText={setPassword}
        onSubmitEditing={send}
      />
      <Button
        label={isBusy ? 'Un segundo…' : 'Cambiarla'}
        disabled={isBusy}
        onPress={send}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
});
