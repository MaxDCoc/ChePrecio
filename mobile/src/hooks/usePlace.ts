import * as Location from 'expo-location';
import { NO_PLACE, type Place } from '@/lib/place';
import { createStored } from './useStored';

export const placeStore = createStored<Place>('place', NO_PLACE);

export const usePlace = placeStore.useStored;
export const setPlace = placeStore.set;

// Unas cinco cuadras: menos que eso no cambia qué sucursales hay cerca
const MOVED_DEGREES = 0.005;

// Si la persona usa su ubicación, al abrir la app se actualiza sola. No vuelve
// a pedir permiso, y si algo falla queda la que estaba.
export async function refreshPlace() {
  try {
    await placeStore.ready;
    if (!placeStore.get().point?.isCurrent) return;
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return;
    const position = await Location.getLastKnownPositionAsync();
    // Puede haber elegido otra ciudad mientras tanto
    const place = placeStore.get();
    if (!position || !place.point?.isCurrent) return;

    const { latitude: lat, longitude: lng } = position.coords;
    const hasMoved =
      Math.abs(lat - place.point.lat) > MOVED_DEGREES ||
      Math.abs(lng - place.point.lng) > MOVED_DEGREES;
    if (hasMoved) setPlace({ ...place, point: { ...place.point, lat, lng } });
  } catch {
    // Sin ubicación nueva, sigue la anterior
  }
}
