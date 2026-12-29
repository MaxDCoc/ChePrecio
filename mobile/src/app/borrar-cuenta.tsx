import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useAccount } from '@/account';
import { Button } from '@/components/Button';
import { Page } from '@/components/Page';
import { type Part, Reading } from '@/components/Reading';
import { Text } from '@/components/Text';
import { CONTACT } from '@/lib/contact';
import { space } from '@/theme';

const PARTS: Part[] = [
  {
    title: 'Cómo se hace',
    text: [
      '1. Ingresá con tu mail y tu contraseña. Si te la olvidaste, ahí mismo la podés cambiar.',
      '2. En "Mi perfil", entrá a "Tu cuenta".',
      '3. Tocá "Borrar mi cuenta" y confirmá.',
    ],
  },
  {
    title: 'Qué se borra',
    text: [
      'Tu mail, tu contraseña, tus favoritos, tu lista, tus tarjetas, lo que te interesa y lo que contaste de tus cosas. Se elimina en el momento y no se puede deshacer.',
    ],
  },
  {
    title: 'Qué queda',
    text: [
      'Cuántas fotos se reconocieron cada día, sin decir quién las sacó. Y las copias de seguridad, que se borran solas a los 35 días.',
    ],
  },
];

// Se puede abrir desde internet, sin tener la app: Google Play lo pide
export default function DeleteAccountScreen() {
  const account = useAccount();
  return (
    <Page isNarrow title="Borrar tu cuenta de ChePrecio">
      <View style={styles.content}>
        <Reading parts={PARTS} />
        <Button
          label={account ? 'Ir a mi cuenta' : 'Ingresar para borrarla'}
          onPress={() =>
            account
              ? router.push('/cuenta')
              : router.push({
                  pathname: '/ingresar',
                  params: { modo: 'ingreso', volver: '/cuenta' },
                })
          }
        />
        {CONTACT && (
          <Text>
            ¿No podés entrar? Escribinos a {CONTACT} desde el mail de tu cuenta
            y la borramos nosotros.
          </Text>
        )}
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.xl },
});
