import type { ProductResult } from '@/api/types';
import { createStored } from './useStored';

const MAX = 12;
const stored = createStored<ProductResult[]>('recents', []);

export const useRecents = stored.useStored;

// Lo último que se miró, primero y sin repetir
export function addRecent(product: ProductResult) {
  const others = stored.get().filter((one) => one.id !== product.id);
  stored.set([product, ...others].slice(0, MAX));
}
