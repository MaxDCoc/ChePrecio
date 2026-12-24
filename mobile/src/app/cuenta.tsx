import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { deleteAccount, signOut, useAccount } from '@/account';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { MenuRow } from '@/components/MenuRow';
import { Page } from '@/components/Page';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useSubmit } from '@/hooks/useSubmit';
import { space } from '@/theme';

export default function AccountScreen() {
  const account = useAccount();
  const [isAsking, setIsAsking] = useState(false);
  const leaving = useSubmit();
  const deleting = useSubmit();
  if (!account) return <Redirect href="/perfil" />;
  return (
    <Page isNarrow title="Tu cuenta">
      <View style={styles.content}>
        <Card style={styles.who}>
          <Icon name="account-circle-outline" size={40} />
          <View style={styles.text}>
            <Text variant="strong" numberOfLines={2}>
              {account.email}
            </Text>
            <Text variant="small">
              Tus favoritos, tu lista, tus tarjetas y lo que querés ver se
              guardan solos. Tu ubicación, no: queda en este dispositivo.
            </Text>
          </View>
        </Card>
        <Card style={styles.menu}>
          <MenuRow
            isFirst
            icon="lock-outline"
            title="Cambiar la contraseña"
            onPress={() => router.push('/clave')}
          />
          <MenuRow
            icon="logout"
            title={leaving.isBusy ? 'Saliendo…' : 'Salir de la cuenta'}
            detail="Lo tuyo queda guardado para cuando vuelvas"
            onPress={() => void leaving.submit(signOut)}
          />
          <MenuRow
            icon="trash-can-outline"
            title="Borrar mi cuenta"
            detail="Tu mail, tus cosas y todo lo que elegiste"
            onPress={() => setIsAsking(true)}
          />
        </Card>
      </View>
      {isAsking && (
        <Sheet
          title="¿Borrar tu cuenta?"
          onClose={() => setIsAsking(false)}
          footer={
            <>
              <View style={styles.text}>
                <Button
                  kind="quiet"
                  label="No, dejala"
                  onPress={() => setIsAsking(false)}
                />
              </View>
              <View style={styles.text}>
                <Button
                  kind="danger"
                  label={deleting.isBusy ? 'Borrando…' : 'Sí, borrarla'}
                  disabled={deleting.isBusy}
                  onPress={() => void deleting.submit(deleteAccount)}
                />
              </View>
            </>
          }
        >
          <Text color="soft">
            Se borra todo ahora mismo, en este y en tus otros dispositivos. No
            se puede deshacer.
          </Text>
          {deleting.error && (
            <Text color="bad" accessibilityLiveRegion="polite">
              {deleting.error}
            </Text>
          )}
        </Sheet>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  menu: { paddingVertical: space.xs },
  text: { flex: 1, gap: 2 },
});
