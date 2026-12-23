import * as Location from 'expo-location';
import { useState } from 'react';

type Result =
  | { status: 'idle' | 'loading' }
  // "blocked": ya dijo que no y el teléfono no vuelve a preguntar
  | { status: 'denied' | 'blocked' | 'failed' };

// Pide la ubicación solo cuando la persona toca el botón
export function useLocate(
  onFound: (point: { lat: number; lng: number }) => void,
) {
  const [result, setResult] = useState<Result>({ status: 'idle' });

  const locate = async () => {
    setResult({ status: 'loading' });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setResult({ status: permission.canAskAgain ? 'denied' : 'blocked' });
        return;
      }
      // La última conocida sale al instante, y para esto alcanza
      const position =
        (await Location.getLastKnownPositionAsync({
          maxAge: 10 * 60_000,
          requiredAccuracy: 500,
        }).catch(() => null)) ??
        (await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }));
      setResult({ status: 'idle' });
      onFound({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
      });
    } catch {
      setResult({ status: 'failed' });
    }
  };

  return { status: result.status, locate };
}
