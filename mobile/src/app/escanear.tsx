import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { fetchByBarcode, productQuery, queryClient } from '@/api/queries';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Rail } from '@/components/Rail';
import { Text } from '@/components/Text';
import { success } from '@/lib/haptics';
import { colors, fonts, space, TOUCH } from '@/theme';

// Los códigos de los productos. En la web la cámara solo lee QR, así que ahí
// el número se escribe.
const CODES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;
const CAN_SCAN = Platform.OS !== 'web';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function ScanScreen() {
  const { top } = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [typed, setTyped] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // La cámara avisa muchas veces por segundo: solo vale el primer aviso
  const isBusy = useRef(false);

  const find = async (code: string) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsLoading(true);
    setProblem(null);
    try {
      const product = await fetchByBarcode(code);
      queryClient.setQueryData(productQuery(product.id).queryKey, product);
      success();
      router.replace({
        pathname: '/producto/[id]',
        params: { id: product.id },
      });
    } catch (error) {
      setProblem(
        error instanceof ApiError && error.status === 404
          ? `No tenemos el código ${code}. Probá buscarlo por el nombre.`
          : error instanceof Error
            ? error.message
            : 'No pudimos buscarlo. Probá de nuevo.',
      );
      setIsLoading(false);
      // "isBusy" sigue: si no, la cámara volvería a leer el mismo código
    }
  };

  const retry = () => {
    isBusy.current = false;
    setProblem(null);
  };

  const submit = () => {
    isBusy.current = false;
    void find(typed);
  };

  const isCameraOn = CAN_SCAN && permission?.granted;
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {isCameraOn && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: [...CODES] }}
          onBarcodeScanned={({ data }) => void find(data)}
        />
      )}
      <View style={[styles.top, { paddingTop: top + space.s }]}>
        <RoundButton icon="close" label="Cerrar" onPress={close} />
        {isCameraOn && (
          <RoundButton
            icon={torch ? 'flashlight-off' : 'flashlight'}
            label={torch ? 'Apagar la linterna' : 'Prender la linterna'}
            onPress={() => setTorch(!torch)}
          />
        )}
      </View>

      <View style={styles.middle}>
        {isCameraOn && !problem && <View style={styles.frame} />}
        <View style={styles.message} accessibilityLiveRegion="polite">
          {isLoading ? (
            <ActivityIndicator color={colors.tag} size="large" />
          ) : problem ? (
            <>
              <Text variant="heading" color="paper" style={styles.center}>
                {problem}
              </Text>
              <View style={styles.actions}>
                <Button
                  kind="quiet"
                  label="Buscar por nombre"
                  onPress={() => router.dismissTo('/')}
                />
                {isCameraOn && (
                  <Button kind="quiet" label="Leer otro" onPress={retry} />
                )}
              </View>
            </>
          ) : isCameraOn ? (
            <Text variant="heading" color="paper" style={styles.center}>
              Apuntá al código de barras
            </Text>
          ) : CAN_SCAN && permission ? (
            <>
              <Text variant="heading" color="paper" style={styles.center}>
                Para leer códigos hace falta la cámara
              </Text>
              <Button
                kind="quiet"
                icon="camera"
                label={
                  permission.canAskAgain
                    ? 'Permitir la cámara'
                    : 'Abrir los ajustes'
                }
                onPress={() =>
                  void (permission.canAskAgain
                    ? requestPermission()
                    : Linking.openSettings())
                }
              />
            </>
          ) : (
            !CAN_SCAN && (
              <Text variant="heading" color="paper" style={styles.center}>
                Escribí los números que están abajo de las barras
              </Text>
            )
          )}
        </View>
      </View>

      <Rail>
        <TextInput
          value={typed}
          onChangeText={(text) => setTyped(text.replace(/\D/g, ''))}
          onSubmitEditing={() => typed.length >= 7 && submit()}
          placeholder={
            CAN_SCAN ? 'O escribí el número' : 'El número del código'
          }
          placeholderTextColor={colors.inkSoft}
          accessibilityLabel="Número del código de barras"
          inputMode="numeric"
          returnKeyType="search"
          maxLength={14}
          maxFontSizeMultiplier={1.4}
          autoFocus={!CAN_SCAN}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buscar este código"
          disabled={typed.length < 7 || isLoading}
          style={[styles.go, typed.length < 7 && styles.disabled]}
          onPress={submit}
        >
          <Icon name="magnify" size={26} />
        </Pressable>
      </Rail>
    </KeyboardAvoidingView>
  );
}

interface RoundButtonProps {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
}

function RoundButton({ icon, label, onPress }: RoundButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.round}
      onPress={onPress}
    >
      <Icon name={icon} color="paper" size={26} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
  },
  round: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(35, 27, 82, 0.7)',
  },
  middle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xl,
    padding: space.xl,
  },
  // Ancho y bajo, como un código de barras
  frame: {
    width: '100%',
    maxWidth: 320,
    aspectRatio: 1.8,
    borderWidth: 4,
    borderColor: colors.tag,
    borderRadius: 8,
  },
  message: {
    alignItems: 'center',
    gap: space.l,
    padding: space.l,
    borderRadius: 8,
    backgroundColor: 'rgba(35, 27, 82, 0.8)',
  },
  center: { textAlign: 'center' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.s,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: TOUCH + 4,
    paddingHorizontal: space.m,
    borderRadius: 8,
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.ink,
    backgroundColor: colors.paper,
    outlineStyle: 'none' as never,
  },
  go: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.tag,
  },
  disabled: { opacity: 0.45 },
});
