import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { fetchByBarcode, productQuery, queryClient } from '@/api/queries';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { HeaderButton } from '@/components/HeaderButton';
import { goBack, Page } from '@/components/Page';
import { Text } from '@/components/Text';
import { success } from '@/lib/haptics';
import { radius, space, useColors } from '@/theme';

// Los códigos de los productos. En la web la cámara solo lee QR, así que ahí
// el número se escribe.
const CODES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;
const MIN_DIGITS = 7;

function useBarcode() {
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
      // Sigue ocupado: si no, la cámara volvería a leer el mismo código
    }
  };
  const retry = () => {
    isBusy.current = false;
    setProblem(null);
  };
  return { isLoading, problem, find, retry };
}

type Barcode = ReturnType<typeof useBarcode>;

export default function ScanScreen() {
  const barcode = useBarcode();
  return Platform.OS === 'web' ? (
    <TypeCode barcode={barcode} />
  ) : (
    <Scanner barcode={barcode} />
  );
}

function CodeField({
  barcode: { find, retry, isLoading },
  label,
  autoFocus,
}: {
  barcode: Barcode;
  label: string;
  autoFocus?: boolean;
}) {
  const [code, setCode] = useState('');
  const isShort = code.length < MIN_DIGITS;
  const submit = () => {
    if (isShort || isLoading) return;
    retry();
    void find(code);
  };
  return (
    <View style={styles.code}>
      <Field
        icon="barcode"
        label={label}
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
        onClear={() => setCode('')}
        onSubmitEditing={submit}
        inputMode="numeric"
        returnKeyType="search"
        maxLength={14}
        autoFocus={autoFocus}
      />
      {(autoFocus || !isShort) && (
        <Button
          icon="magnify"
          label={isLoading ? 'Buscando…' : 'Buscar este código'}
          disabled={isShort || isLoading}
          onPress={submit}
        />
      )}
    </View>
  );
}

function TypeCode({ barcode }: { barcode: Barcode }) {
  return (
    <Page isNarrow title="Código de barras">
      <View style={styles.typed}>
        <Text color="soft">
          Escribí los números que están abajo de las barras. Desde el celular,
          con la app, los lee la cámara.
        </Text>
        <CodeField barcode={barcode} label="El número del código" autoFocus />
        {barcode.problem && (
          <Card style={styles.problem}>
            <Text accessibilityLiveRegion="polite">{barcode.problem}</Text>
            <Button
              kind="quiet"
              label="Buscar por nombre"
              onPress={() => router.navigate('/buscar')}
            />
          </Card>
        )}
      </View>
    </Page>
  );
}

function Scanner({ barcode }: { barcode: Barcode }) {
  const { isLoading, problem, find, retry } = barcode;
  const colors = useColors();
  const isCalm = useReducedMotion();
  const { top, bottom } = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const isCameraOn = permission?.granted;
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
        <View style={styles.round}>
          <HeaderButton
            icon="close"
            label="Cerrar"
            color="plate"
            onPress={goBack}
          />
        </View>
        {isCameraOn && (
          <View style={styles.round}>
            <HeaderButton
              icon={torch ? 'flashlight-off' : 'flashlight'}
              label={torch ? 'Apagar la linterna' : 'Prender la linterna'}
              color="plate"
              onPress={() => setTorch(!torch)}
            />
          </View>
        )}
      </View>

      <View style={styles.middle}>
        {isCameraOn && !problem && (
          <View style={[styles.frame, { borderColor: colors.sun }]}>
            {!isCalm && (
              <Animated.View
                style={[styles.beam, { backgroundColor: colors.sun }, SWEEP]}
              />
            )}
          </View>
        )}
        <View style={styles.message} accessibilityLiveRegion="polite">
          {isLoading ? (
            <ActivityIndicator color={colors.sun} size="large" />
          ) : problem ? (
            <>
              <Text variant="heading" color="plate" style={styles.center}>
                {problem}
              </Text>
              <View style={styles.actions}>
                <Button
                  label="Buscar por nombre"
                  onPress={() => router.replace('/buscar')}
                />
                {isCameraOn && (
                  <Button kind="quiet" label="Leer otro" onPress={retry} />
                )}
              </View>
            </>
          ) : isCameraOn ? (
            <Text variant="heading" color="plate" style={styles.center}>
              Apuntá al código de barras
            </Text>
          ) : (
            permission && (
              <>
                <Text variant="heading" color="plate" style={styles.center}>
                  Para leer códigos hace falta la cámara
                </Text>
                <Button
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
            )
          )}
        </View>
      </View>
      <View
        style={{
          padding: space.l,
          paddingBottom: Math.max(bottom, space.l),
          backgroundColor: colors.bg,
        }}
      >
        <CodeField barcode={barcode} label="O escribí el número" />
      </View>
    </KeyboardAvoidingView>
  );
}

const FRAME_HEIGHT = 170;
const SWEEP = {
  animationName: {
    from: { transform: [{ translateY: 12 }] },
    to: { transform: [{ translateY: FRAME_HEIGHT - 24 }] },
  },
  animationDuration: 1400,
  animationIterationCount: 'infinite',
  animationDirection: 'alternate',
  animationTimingFunction: 'ease-in-out',
} as const;

const DARK = 'rgba(10, 17, 48, 0.75)';

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0A1130' },
  typed: { padding: space.l, paddingTop: space.s, gap: space.l },
  code: { gap: space.m },
  problem: { gap: space.m },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: space.l,
  },
  round: { borderRadius: radius.full, backgroundColor: DARK },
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
    height: FRAME_HEIGHT,
    borderWidth: 4,
    borderRadius: radius.l,
    overflow: 'hidden',
  },
  beam: { height: 3, marginHorizontal: space.m, borderRadius: 2 },
  message: {
    alignItems: 'center',
    gap: space.l,
    padding: space.l,
    borderRadius: radius.l,
    backgroundColor: DARK,
  },
  center: { textAlign: 'center' },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: space.s,
  },
});
