import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

// Alcanza para leer la letra chica, y pesa menos de un mega
const MAX_SIDE = 1280;

export interface Photo {
  uri: string;
  width: number;
  height: number;
}

// Achica la foto y la deja lista para mandar. Al pasarla a JPEG de nuevo se
// pierden los datos que guarda la cámara, como dónde se sacó.
export async function toUpload({
  uri,
  width,
  height,
}: Photo): Promise<FormData> {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > MAX_SIDE) {
    context.resize(width > height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const small = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.8,
  });
  const form = new FormData();
  if (Platform.OS === 'web') {
    const file = await (await fetch(small.uri)).blob();
    form.append('photo', file, 'foto.jpg');
  } else {
    // Así se adjunta un archivo en React Native
    const file = { uri: small.uri, name: 'foto.jpg', type: 'image/jpeg' };
    form.append('photo', file as unknown as Blob);
  }
  return form;
}
