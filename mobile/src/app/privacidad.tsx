import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { Page } from '@/components/Page';
import { type Part, Reading } from '@/components/Reading';
import { Text } from '@/components/Text';
import { CONTACT } from '@/lib/contact';
import { space } from '@/theme';

const PARTS: Part[] = [
  {
    title: 'Lo corto',
    text: [
      'Podés usar ChePrecio sin cuenta y sin decirnos quién sos. No vendemos tus datos, no mostramos publicidad y no seguimos lo que hacés en otras páginas.',
    ],
  },
  {
    title: 'Si no tenés cuenta',
    text: [
      'Tus favoritos, tu lista, tus tarjetas y lo que miraste quedan en tu dispositivo.',
      'Para buscar, la app le manda a nuestro servidor lo que escribís o el código que escaneás. No lo guardamos junto a nada que diga quién sos.',
    ],
  },
  {
    title: 'Si creás una cuenta',
    text: [
      'Guardamos tu mail, tu contraseña cifrada (nadie la puede leer), tus favoritos, tu lista, qué tarjetas y clubes marcaste, los rubros que te interesan y los colores que elegiste.',
      'También queda anotado cuándo ingresaste y desde qué conexión y dispositivo, para cuidar tu cuenta.',
      'De tus tarjetas guardamos solo el nombre, por ejemplo "Visa". Nunca te pedimos el número.',
      'Si contás cuánto te duró algo, lo guardamos en tu cuenta. A los demás les mostramos solo promedios, y recién cuando contaron cinco personas o más.',
    ],
  },
  {
    title: 'Tu ubicación',
    text: [
      'Es opcional. Queda en tu dispositivo, no en tu cuenta. Para mostrarte los locales cercanos, le mandamos al servidor un punto aproximado, de unos 100 metros, y no lo guardamos.',
      'Si escribís una dirección, la busca el servicio de mapas del Estado argentino (Georef).',
    ],
  },
  {
    title: 'La cámara y tus fotos',
    text: [
      'Los códigos de barras se leen en tu dispositivo.',
      'Si le sacás una foto a un producto, se la mandamos a Anthropic, la empresa de la inteligencia artificial que lo reconoce. Nosotros no guardamos la foto: solo anotamos que usaste una, para el máximo por día. Anthropic la puede conservar un tiempo, según sus propias reglas. Tratá de que no salgan personas.',
    ],
  },
  {
    title: 'Quiénes nos ayudan a que funcione',
    text: [
      'Supabase guarda la base de datos y las cuentas. Vercel publica la app y el servidor. Anthropic reconoce las fotos. Sus computadoras pueden estar fuera de la Argentina. Como cualquier servicio de internet, guardan por un tiempo registros técnicos de los pedidos, con la dirección de donde vienen.',
      'Las fotos y los logos de los productos se bajan de las páginas de las tiendas: ellas ven tu dirección de internet, como cuando entrás a su página. Cuando tocás "Ir a la tienda" o abrís el mapa, valen las reglas de ese sitio.',
    ],
  },
  {
    title: 'Para cuidar el servicio',
    text: [
      'Contamos cuántos pedidos llegan por minuto desde cada conexión, para que nadie sature la app. Esa cuenta no se guarda.',
      'Si algo se rompe, la app nos avisa qué pantalla falló y por qué, sin decir a quién le pasó. Esos avisos se borran cuando el problema lleva tres meses sin aparecer.',
    ],
  },
  {
    title: 'Cuánto tiempo',
    text: [
      'Lo de tu cuenta queda hasta que la borres. Cuando la borrás, se elimina en el momento. Puede quedar en las copias de seguridad hasta 35 días más, y después también se borra de ahí.',
    ],
  },
  {
    title: 'Tus derechos',
    text: [
      'Podés ver y cambiar tus datos desde la app, y borrar todo cuando quieras.',
      'La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, atiende las denuncias y reclamos de quienes vean afectados sus derechos por el incumplimiento de las normas de protección de datos personales.',
    ],
  },
];

export default function PrivacyScreen() {
  return (
    <Page isNarrow title="Privacidad">
      <View style={styles.content}>
        <Text variant="small">Vale desde el 29 de diciembre de 2026.</Text>
        <Reading parts={PARTS} />
        {CONTACT && <Text>Por cualquier duda, escribinos a {CONTACT}.</Text>}
        <Button
          kind="quiet"
          label="Cómo borrar mi cuenta"
          onPress={() => router.push('/borrar-cuenta')}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.xl },
});
