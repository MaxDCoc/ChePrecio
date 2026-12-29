import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, type TextInput, View } from 'react-native';
import { confirmCode, signIn, signUp } from '@/account';
import { Button } from '@/components/Button';
import { CodeStep } from '@/components/CodeStep';
import { FormField } from '@/components/FormField';
import { Icon, type IconName } from '@/components/Icon';
import { goBack, Page } from '@/components/Page';
import { Press } from '@/components/Press';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { useHasPhotos } from '@/hooks/usePhotoMatch';
import { useSubmit } from '@/hooks/useSubmit';
import { emailProblem, MIN_PASSWORD, passwordProblem } from '@/lib/account';
import { success } from '@/lib/haptics';
import { space, TOUCH } from '@/theme';

type Mode = 'registro' | 'ingreso';

const PHOTOS: [IconName, string] = [
  'camera-outline',
  'Reconocé un producto sacándole una foto',
];
const REASONS: [IconName, string][] = [
  ['devices', 'Tus favoritos, tu lista y tus tarjetas, en todos tus equipos'],
  ['calendar-clock', 'Contá cuánto te duró algo y ayudá a los demás'],
];

export default function SignInScreen() {
  const params = useLocalSearchParams<{ modo?: Mode; volver?: string }>();
  const [mode, setMode] = useState<Mode>(params.modo ?? 'registro');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Lo que falta se marca recién al tocar el botón
  const [isChecked, setIsChecked] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const { isBusy, error, setError, submit } = useSubmit();
  const passwordInput = useRef<TextInput>(null);
  const isNew = mode === 'registro';
  const hasPhotos = useHasPhotos();

  const enter = () => {
    success();
    // Venía a hacer algo puntual: esa pantalla quedó abierta debajo. Si se
    // recargó la página ya no está, y se abre de nuevo.
    if (params.volver?.startsWith('/')) {
      router.dismissTo(params.volver as Href);
    } else if (isNew) router.replace('/bienvenida');
    else goBack();
  };
  const send = () => {
    setIsChecked(true);
    if (emailProblem(email) || (isNew && passwordProblem(password))) return;
    void submit(async () => {
      const run = isNew ? signUp : signIn;
      const outcome = await run(email.trim(), password);
      if (outcome === 'confirm') setNeedsCode(true);
      else enter();
    });
  };

  if (needsCode) {
    return (
      <Page isNarrow title="Confirmá tu mail">
        <View style={styles.content}>
          <CodeStep
            email={email.trim()}
            type="email"
            onCode={async (code) => {
              await confirmCode(email.trim(), code, 'email');
              enter();
            }}
          />
        </View>
      </Page>
    );
  }
  return (
    <Page isNarrow title={isNew ? 'Creá tu cuenta' : 'Ingresá'}>
      <View style={styles.content}>
        <Segmented
          label="Qué querés hacer"
          options={[
            { id: 'registro', label: 'Soy nuevo' },
            { id: 'ingreso', label: 'Ya tengo cuenta' },
          ]}
          selected={mode}
          onSelect={(next) => {
            setMode(next);
            setIsChecked(false);
            setError(null);
          }}
        />
        {isNew && (
          <View style={styles.reasons}>
            {(hasPhotos ? [...REASONS, PHOTOS] : REASONS).map(
              ([icon, text]) => (
                <View key={text} style={styles.reason}>
                  <Icon name={icon} size={24} />
                  <Text style={styles.text}>{text}</Text>
                </View>
              ),
            )}
          </View>
        )}
        <FormField
          label="Tu mail"
          value={email}
          error={isChecked ? emailProblem(email) : null}
          inputMode="email"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onChangeText={setEmail}
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <FormField
          ref={passwordInput}
          isPassword
          label="Contraseña"
          value={password}
          hint={isNew ? `${MIN_PASSWORD} letras o números, o más.` : undefined}
          error={isChecked && isNew ? passwordProblem(password) : null}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          textContentType={isNew ? 'newPassword' : 'password'}
          returnKeyType="go"
          onChangeText={setPassword}
          onSubmitEditing={send}
        />
        {error && (
          <Text color="bad" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        <Button
          label={
            isBusy ? 'Un segundo…' : isNew ? 'Crear mi cuenta' : 'Ingresar'
          }
          disabled={isBusy}
          onPress={send}
        />
        {isNew ? (
          <Press
            accessibilityRole="link"
            style={styles.link}
            onPress={() => router.push('/privacidad')}
          >
            <Text variant="small" style={styles.note}>
              Guardamos tu mail y lo que elijas, nada más. Podés borrar todo
              cuando quieras. Leé cómo cuidamos tus datos.
            </Text>
          </Press>
        ) : (
          <Press
            accessibilityRole="link"
            style={styles.link}
            onPress={() =>
              router.push({
                pathname: '/clave',
                params: { mail: email.trim() },
              })
            }
          >
            <Text variant="strong">Me olvidé la contraseña</Text>
          </Press>
        )}
        <Button
          kind="quiet"
          label="Seguir sin cuenta"
          accessibilityHint="La app funciona igual"
          onPress={goBack}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
  reasons: { gap: space.m, paddingVertical: space.xs },
  reason: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  text: { flex: 1 },
  link: {
    minHeight: TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: { textAlign: 'center' },
});
