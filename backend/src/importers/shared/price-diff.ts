// src/importers/shared/price-diff.ts

export interface PriceTag {
  listCents: number;
  promo1Cents: number | null;
  promo1Text: string | null;
  promo2Cents: number | null;
  promo2Text: string | null;
  // Dónde comprarlo, si es una tienda online
  url?: string | null;
}

// Un precio de un producto y las sucursales donde es el mismo
export interface StorePrice extends PriceTag {
  productId: string;
  storeIds: number[];
}

export interface CurrentPrice extends StorePrice {
  id: string;
  validFrom: string;
}

export interface PriceChanges {
  // Filas que dejan de estar vigentes
  close: string[];
  // Filas que siguen vigentes, pero en otras sucursales
  regroup: { id: string; storeIds: number[] }[];
  // Precio anterior de las sucursales que pasaron a tener otro
  history: (StorePrice & { validFrom: string })[];
  // Precios que no existían
  add: StorePrice[];
}

// Compara los precios vigentes de una cadena con los nuevos.
// Si cambia una sola sucursal, el historial guarda solo esa sucursal y no
// el grupo entero: si no, el 90% del historial serían filas repetidas.
// En unchanged van los precios nuevos que ya se sabe que están iguales, y
// entonces current no los trae.
export function diffPrices(
  current: CurrentPrice[],
  incoming: StorePrice[],
  unchanged: Set<StorePrice> = new Set(),
): PriceChanges {
  const changes: PriceChanges = {
    close: [],
    regroup: [],
    history: [],
    add: [],
  };
  const pending = new Map(
    incoming
      .filter((price) => !unchanged.has(price))
      .map((price) => [priceKey(price), price]),
  );
  const nowSold = new Map<string, StorePrice[]>();
  for (const price of incoming) {
    const prices = nowSold.get(price.productId);
    if (prices) prices.push(price);
    else nowSold.set(price.productId, [price]);
  }

  for (const old of current) {
    const key = priceKey(old);
    const match = pending.get(key);
    if (!match) {
      changes.close.push(old.id);
      continue;
    }
    pending.delete(key);

    const stores = new Set(match.storeIds);
    const left = old.storeIds.filter((id) => !stores.has(id));
    if (left.length === 0 && stores.size === old.storeIds.length) continue;
    changes.regroup.push({ id: old.id, storeIds: match.storeIds });

    // Solo cuentan las que ahora tienen otro precio. Si una sucursal no
    // informó el producto, puede ser falta de stock: no es un cambio.
    const others = new Set(
      left.length > 0
        ? nowSold.get(old.productId)?.flatMap((p) => p.storeIds)
        : [],
    );
    const changed = left.filter((id) => others.has(id));
    if (changed.length > 0) changes.history.push({ ...old, storeIds: changed });
  }

  changes.add = [...pending.values()];
  return changes;
}

function priceKey(price: StorePrice): string {
  return [
    price.productId,
    price.listCents,
    price.promo1Cents,
    price.promo1Text,
    price.promo2Cents,
    price.promo2Text,
  ].join('|');
}
