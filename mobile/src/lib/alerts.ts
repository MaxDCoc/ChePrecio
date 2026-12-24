import type { ProductResult } from '@/api/types';

export interface Drop extends ProductResult {
  // Lo que salía cuando se guardó
  wasCents: number;
  percent: number;
}

// Por menos que esto no vale la pena avisar
const MIN_PERCENT = 3;

// Los que bajaron desde que se guardaron, primero los que más bajaron
export function findDrops(
  saved: ProductResult[],
  today: ProductResult[],
): Drop[] {
  const now = new Map(today.map((product) => [product.id, product]));
  return saved
    .flatMap(({ id, cents: wasCents }) => {
      const product = now.get(id);
      if (!product) return [];
      const percent = Math.floor(100 - (product.cents * 100) / wasCents);
      return percent >= MIN_PERCENT ? [{ ...product, wasCents, percent }] : [];
    })
    .sort((a, b) => b.percent - a.percent);
}
