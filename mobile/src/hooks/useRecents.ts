import type { PricedProduct } from '@/api/types';
import { createStored } from './useStored';

const MAX = 12;
const stored = createStored<PricedProduct[]>('recents', []);

export const useRecents = stored.useStored;

// Lo último que se miró, primero y sin repetir
export function addRecent(product: PricedProduct) {
  const others = stored.get().filter((one) => one.id !== product.id);
  stored.set([product, ...others].slice(0, MAX));
}
