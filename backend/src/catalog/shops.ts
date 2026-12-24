// src/catalog/shops.ts
import type { ShopBrand } from './catalog.types';

export interface ChainRow {
  id: number;
  name: string;
  branches: number;
  nearby: number;
  isOnline: boolean;
}

// El SEPA separa los formatos de una misma marca. Para la gente son una sola.
const BRANDS: [name: string, pattern: RegExp][] = [
  ['Carrefour', /^carrefour/i],
  ['Changomás', /changom[aá]s/i],
  ['Comodín', /comod[ií]n/i],
];

// Junta las cadenas de cada marca. Primero, las que tienen más sucursales
// cerca; después, las más grandes.
export function groupByBrand(chains: ChainRow[]): ShopBrand[] {
  const brands = new Map<string, ShopBrand>();
  for (const chain of chains) {
    const name =
      BRANDS.find(([, pattern]) => pattern.test(chain.name))?.[0] ?? chain.name;
    const brand = brands.get(name);
    if (brand) {
      brand.chainIds.push(chain.id);
      brand.branches += chain.branches;
      brand.nearby += chain.nearby;
      brand.isOnline ||= chain.isOnline;
    } else {
      brands.set(name, {
        name,
        chainIds: [chain.id],
        branches: chain.branches,
        nearby: chain.nearby,
        isOnline: chain.isOnline,
      });
    }
  }
  return [...brands.values()].sort(
    (a, b) =>
      b.nearby - a.nearby ||
      b.branches - a.branches ||
      a.name.localeCompare(b.name, 'es'),
  );
}
