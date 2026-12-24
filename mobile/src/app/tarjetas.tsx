import { StyleSheet, View } from 'react-native';
import { useAccount } from '@/account';
import { queryClient } from '@/api/queries';
import { Page } from '@/components/Page';
import { PaymentPicker } from '@/components/PaymentPicker';
import { Text } from '@/components/Text';
import { space } from '@/theme';

export default function PaymentsScreen() {
  const account = useAccount();
  return (
    <Page
      isNarrow
      title="Mis tarjetas y clubes"
      onRefresh={() => queryClient.invalidateQueries()}
    >
      <View style={styles.content}>
        <Text color="soft">
          Marcá lo que tenés y en cada producto te decimos cuánto pagás vos.
          {account
            ? ' Queda guardado en tu cuenta'
            : ' Queda solo en este dispositivo'}
          : nunca te pedimos números de tarjeta.
        </Text>
        <PaymentPicker />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.l, paddingTop: space.s, gap: space.l },
});
