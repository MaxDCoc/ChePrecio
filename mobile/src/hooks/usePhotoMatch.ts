import { useMutation, useQuery } from '@tanstack/react-query';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { authorized } from '@/account';
import { configQuery, near } from '@/api/queries';
import type { PhotoMatch } from '@/api/types';
import { success } from '@/lib/haptics';
import { type Photo, toUpload } from '@/lib/photo';
import { placeStore } from './usePlace';

// Leer una foto tarda más que lo demás
const TIMEOUT_MS = 60_000;

// ¿El servidor reconoce fotos? Mientras no se sepa, no se ofrece.
export const useHasPhotos = () =>
  useQuery(configQuery).data?.hasPhotos ?? false;

// ¿Qué producto es el de esta foto?
export function usePhotoMatch() {
  return useMutation({
    // Null si se arrepintió de elegir una
    mutationFn: async (take: () => Promise<Photo | null>) => {
      const photo = await take();
      if (!photo) return null;
      return authorized<PhotoMatch>('/products/photo', {
        method: 'POST',
        // Para decir dónde sale menos cada uno
        params: near(placeStore.get()),
        body: await toUpload(photo),
        timeout: TIMEOUT_MS,
      });
    },
    onSuccess: (match) => {
      if (match && match.products.length > 0) success();
    },
  });
}

export async function pickPhoto(): Promise<Photo | null> {
  const picked = await launchImageLibraryAsync({ mediaTypes: ['images'] });
  return picked.assets?.[0] ?? null;
}
