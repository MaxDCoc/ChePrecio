import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
import { useAccount } from '@/account';
import { ApiError } from '@/api/client';
import { fetchByBarcode, productQuery, queryClient } from '@/api/queries';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Field } from '@/components/Field';
import { HeaderButton } from '@/components/HeaderButton';
import { Icon } from '@/components/Icon';
import { goBack, Page } from '@/components/Page';
import { PhotoResult } from '@/components/PhotoResult';
import { Press } from '@/components/Press';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { pickPhoto, useHasPhotos, usePhotoMatch } from '@/hooks/usePhotoMatch';
import { success } from '@/lib/haptics';
import type { Photo } from '@/lib/photo';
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
type PhotoReader = ReturnType<typeof usePhotoMatch>;

export default function ScanScreen() {
  const barcode = useBarcode();
  const photo = usePhotoMatch();
  const match = photo.data;
  // Se leyó el código en la foto: es ese, no hay nada que elegir
  const sureId = match?.isSure ? match.products[0].id : null;
  useEffect(() => {
    if (!sureId) return;
    router.replace({ pathname: '/producto/[id]', params: { id: sureId } });
  }, [sureId]);

  if (match && !sureId) {
    return <PhotoResult match={match} onRetry={photo.reset} />;
  }
  return Platform.OS === 'web' ? (
    <TypeCode barcode={barcode} photo={photo} />
  ) : (
    <Scanner barcode={barcode} photo={photo} />
  );
}

const askAccount = () =>
  router.push({
    pathname: '/ingresar',
    params: { volver: '/escanear?modo=foto' },
  });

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

function TypeCode({
  barcode,
  photo,
}: {
  barcode: Barcode;
  photo: PhotoReader;
}) {
  const hasPhotos = useHasPhotos();
  const account = useAccount();
  return (
    <Page isNarrow title="Escanear">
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
        {hasPhotos && (
          <Card style={styles.problem}>
            <Text variant="heading" accessibilityRole="header">
              ¿No tenés el código?
            </Text>
            <Text color="soft">
              Mandanos una foto del producto, con la marca a la vista, y te
              decimos cuál es.{!account && ' Para esto hace falta una cuenta.'}
            </Text>
            {photo.error && (
              <Text color="bad" accessibilityLiveRegion="polite">
                {photo.error.message}
              </Text>
            )}
            <Button
              icon="camera"
              label={
                photo.isPending
                  ? 'Mirando la foto…'
                  : account
                    ? 'Elegir una foto'
                    : 'Crear mi cuenta o ingresar'
              }
              disabled={photo.isPending}
              onPress={account ? () => photo.mutate(pickPhoto) : askAccount}
            />
            <Text variant="small">{PRIVACY}</Text>
          </Card>
        )}
      </View>
    </Page>
  );
}

type Mode = 'codigo' | 'foto';

function Scanner({ barcode, photo }: { barcode: Barcode; photo: PhotoReader }) {
  const params = useLocalSearchParams<{ modo?: Mode }>();
  const hasPhotos = useHasPhotos();
  const [mode, setMode] = useState<Mode>(params.modo ?? 'codigo');
  const isPhoto = hasPhotos && mode === 'foto';
  const camera = useRef<CameraView>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const isLoading = isPhoto ? photo.isPending : barcode.isLoading;
  const problem = isPhoto ? (photo.error?.message ?? null) : barcode.problem;
  const retry = isPhoto ? photo.reset : barcode.retry;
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
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: [...CODES] }}
          onCameraReady={() => setIsCameraReady(true)}
          onBarcodeScanned={
            isPhoto ? undefined : ({ data }) => void barcode.find(data)
          }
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
          <View
            style={[
              styles.frame,
              isPhoto && styles.photoFrame,
              { borderColor: colors.sun },
            ]}
          >
            {!isCalm && !isPhoto && (
              <Animated.View
                style={[styles.beam, { backgroundColor: colors.sun }, SWEEP]}
              />
            )}
          </View>
        )}
        <View style={styles.message} accessibilityLiveRegion="polite">
          {isLoading ? (
            <>
              <ActivityIndicator color={colors.sun} size="large" />
              {isPhoto && (
                <Text variant="heading" color="plate">
                  Mirando la foto…
                </Text>
              )}
            </>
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
                  <Button
                    kind="quiet"
                    label={isPhoto ? 'Probar de nuevo' : 'Leer otro'}
                    onPress={retry}
                  />
                )}
              </View>
            </>
          ) : isCameraOn ? (
            <Text variant="heading" color="plate" style={styles.center}>
              {isPhoto
                ? 'Que se lea bien la marca'
                : 'Apuntá al código de barras'}
            </Text>
          ) : (
            permission && (
              <>
                <Text variant="heading" color="plate" style={styles.center}>
                  Para escanear hace falta la cámara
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
          gap: space.m,
          backgroundColor: colors.bg,
        }}
      >
        {hasPhotos && (
          <Segmented<Mode>
            label="Qué escanear"
            options={[
              { id: 'codigo', label: 'Código', icon: 'barcode-scan' },
              { id: 'foto', label: 'Foto', icon: 'camera' },
            ]}
            selected={mode}
            onSelect={setMode}
          />
        )}
        {isPhoto ? (
          <PhotoButtons
            photo={photo}
            canShoot={Boolean(isCameraOn) && isCameraReady}
            shoot={async () =>
              (await camera.current?.takePictureAsync({ quality: 0.8 })) ?? null
            }
          />
        ) : (
          <CodeField barcode={barcode} label="O escribí el número" />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const PRIVACY =
  'Una IA mira la foto solo para reconocer el producto. No la guardamos.';

function PhotoButtons({
  photo,
  canShoot,
  shoot,
}: {
  photo: PhotoReader;
  canShoot: boolean;
  shoot: () => Promise<Photo | null>;
}) {
  const colors = useColors();
  if (!useAccount()) {
    return (
      <View style={styles.code}>
        <Text color="soft">
          Para reconocer un producto por foto hace falta una cuenta.
        </Text>
        <Button label="Crear mi cuenta o ingresar" onPress={askAccount} />
      </View>
    );
  }
  return (
    <View style={styles.code}>
      <View style={styles.shoot}>
        <View style={styles.side}>
          <HeaderButton
            icon="image-outline"
            label="Elegir una foto que ya tengo"
            onPress={() => photo.mutate(pickPhoto)}
          />
        </View>
        <Press
          accessibilityLabel="Sacar la foto"
          depth={0.9}
          disabled={!canShoot || photo.isPending}
          style={[
            styles.shutter,
            { backgroundColor: colors.sun, borderColor: colors.ink },
            (!canShoot || photo.isPending) && styles.off,
          ]}
          onPress={() => photo.mutate(shoot)}
        >
          <Icon name="camera" size={30} color="onSun" />
        </Press>
        <View style={styles.side} />
      </View>
      <Text variant="small" style={styles.center}>
        {PRIVACY}
      </Text>
    </View>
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
  photoFrame: { height: 300 },
  shoot: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center' },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  off: { opacity: 0.5 },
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
