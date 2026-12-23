// src/importers/online/categories.ts

export interface CategorizedOffer {
  // La categoría que le pone la tienda
  category: string;
  isOwnCategory: boolean;
  // La que ya tiene el producto, si otra tienda lo clasificó antes
  current: string | null;
}

const MIN_VOTES = 3;

// Cada tienda clasifica a su manera: lo que una llama "Yerba mate" otra lo
// llama "Yerbas". Se traduce mirando los productos que están en las dos: si
// la mayoría de las "Yerbas" ya están en "Yerba mate", todas van ahí.
export function translateCategories(
  offers: CategorizedOffer[],
): Map<string, string> {
  const votes = new Map<string, Map<string, number>>();
  for (const { category, isOwnCategory, current } of offers) {
    if (isOwnCategory || current === null) continue;
    const counts = votes.get(category) ?? new Map<string, number>();
    counts.set(current, (counts.get(current) ?? 0) + 1);
    votes.set(category, counts);
  }

  const translations = new Map<string, string>();
  for (const [category, counts] of votes) {
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    const [winner, count] = [...counts].sort((a, b) => b[1] - a[1])[0];
    if (count >= MIN_VOTES && count / total >= 0.5) {
      translations.set(category, winner);
    }
  }
  return translations;
}
