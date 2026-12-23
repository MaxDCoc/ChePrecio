// src/importers/sepa/price-collector.ts
import { normalizeCode, isUniversalCode } from '../shared/product-code';
import { parsePrice, type SepaPrice } from './sepa-parser';

export interface CollectedProduct {
  code: string;
  universal: boolean;
  name: string;
  brand: string;
  amount: string;
  unit: string;
  banderas: Set<number>;
}

// Un precio de un producto y todas las sucursales donde es el mismo
export interface PriceVariant {
  product: number;
  listCents: number;
  promo1Cents: number | null;
  promo1Text: string | null;
  promo2Cents: number | null;
  promo2Text: string | null;
  sucursales: number[];
}

interface BanderaPrices {
  variants: Map<string, PriceVariant>;
  rowsRead: number;
}

// Junta las filas del SEPA (una por producto y sucursal) en grupos de
// sucursales con el mismo precio. Así 14 millones de filas pasan a ser
// menos de un millón, sin perder el precio de ninguna sucursal.
export class PriceCollector {
  readonly products: CollectedProduct[] = [];
  readonly banderas = new Map<number, BanderaPrices>();
  private readonly productIndex = new Map<string, number | null>();

  add(line: string): void {
    const row = parsePrice(line.endsWith('\r') ? line.slice(0, -1) : line);
    if (row === 'skip') return;
    if (row === null) {
      // Se cuenta como leída aunque no tenga un precio usable
      this.bandera(Number(line.split('|')[1])).rowsRead++;
      return;
    }
    const bandera = this.bandera(row.bandera);
    bandera.rowsRead++;

    const product = this.productFor(row);
    if (product === null) return;
    this.products[product].banderas.add(row.bandera);

    const key = [
      product,
      row.listCents,
      row.promo1Cents,
      row.promo1Text,
      row.promo2Cents,
      row.promo2Text,
    ].join('|');
    const variant = bandera.variants.get(key);
    if (variant) {
      variant.sucursales.push(Number(row.sucursal));
      return;
    }
    bandera.variants.set(key, {
      product,
      listCents: row.listCents,
      promo1Cents: row.promo1Cents,
      promo1Text: row.promo1Text,
      promo2Cents: row.promo2Cents,
      promo2Text: row.promo2Text,
      sucursales: [Number(row.sucursal)],
    });
  }

  // Algunas filas llegan repetidas. Si un producto aparece con dos precios
  // en la misma sucursal, vale el primero.
  variantsOf(bandera: number): PriceVariant[] {
    const seen = new Map<number, Set<number>>();
    const result: PriceVariant[] = [];
    for (const variant of this.banderas.get(bandera)?.variants.values() ?? []) {
      let stores = seen.get(variant.product);
      if (!stores) seen.set(variant.product, (stores = new Set()));
      const sucursales = variant.sucursales.filter(
        (id) => !stores.has(id) && stores.add(id),
      );
      if (sucursales.length > 0) result.push({ ...variant, sucursales });
    }
    return result;
  }

  private bandera(id: number): BanderaPrices {
    let prices = this.banderas.get(id);
    if (!prices) {
      prices = { variants: new Map(), rowsRead: 0 };
      this.banderas.set(id, prices);
    }
    return prices;
  }

  private productFor(row: SepaPrice): number | null {
    const known = this.productIndex.get(row.rawCode);
    if (known !== undefined) return known;

    const code = normalizeCode(row.rawCode);
    const index = code === null ? null : this.products.length;
    this.productIndex.set(row.rawCode, index);
    if (code !== null) {
      this.products.push({
        code,
        universal: row.markedUniversal && isUniversalCode(code),
        name: row.name,
        brand: row.brand,
        amount: row.amount,
        unit: row.unit,
        banderas: new Set(),
      });
    }
    return index;
  }
}
