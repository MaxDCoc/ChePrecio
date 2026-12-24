// src/catalog/catalog.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ContentUnit } from '../entities';
import { normalizeCode } from '../importers/shared/product-code';
import {
  ALL_SIZES,
  type ComparisonDto,
  type DealsDto,
  type PlaceDto,
} from './catalog.dto';
import * as queries from './catalog.queries';
import type {
  CategoryKind,
  CategoryResult,
  ComparedConsumable,
  ComparedDurable,
  Comparison,
  Deal,
  IssuerPromotions,
  Offer,
  ProductDetail,
  ProductOffers,
  ProductResult,
  Promotion,
  Repair,
  ShopBrand,
} from './catalog.types';
import { toSearchWords } from './search-text';
import { type ChainRow, groupByBrand } from './shops';
import { findSizeRule } from './sizes';

const UNIT_NAMES = { g: 'kg', ml: 'l', unit: 'unit', m: 'm' } as const;

@Injectable()
export class CatalogService {
  constructor(private readonly db: DataSource) {}

  async searchProducts(text: string): Promise<ProductResult[]> {
    const words = toSearchWords(text);
    if (words.length === 0) return [];
    return this.db.query<ProductResult[]>(
      queries.searchProducts(words.length),
      [
        `${words[0]}%`,
        words.map((word) => `% ${word}%`),
        ...words.map((word) => `%${word}%`),
      ],
    );
  }

  async findProduct(id: string): Promise<ProductDetail> {
    const [product] = await this.db.query<ProductDetail[]>(
      queries.PRODUCT_BY_ID,
      [id],
    );
    if (!product) throw new NotFoundException('No encontramos ese producto');
    return product;
  }

  async findByBarcode(code: string): Promise<ProductDetail> {
    const [product] = await this.db.query<ProductDetail[]>(
      queries.PRODUCT_BY_CODE,
      [normalizeCode(code)],
    );
    if (!product) {
      throw new NotFoundException('Todavía no tenemos ese código de barras');
    }
    return product;
  }

  async findOffers(
    productId: string,
    place: PlaceDto,
    date = todayInArgentina(),
  ): Promise<ProductOffers> {
    const offers = await this.db.query<Offer[]>(queries.PRODUCT_OFFERS, [
      productId,
      ...toParams(place),
    ]);
    const chainIds = [...new Set(offers.map((offer) => offer.chainId))];
    const promotions = await this.db.query<Promotion[]>(queries.PROMOTIONS, [
      chainIds,
      date,
    ]);
    return { offers, promotions };
  }

  async findDeals({ chains, ...place }: DealsDto): Promise<Deal[]> {
    return this.db.query<Deal[]>(queries.DEALS, [
      chains?.split(',') ?? null,
      ...toParams(place),
    ]);
  }

  async findShops(): Promise<ShopBrand[]> {
    return groupByBrand(await this.db.query<ChainRow[]>(queries.CHAINS));
  }

  async findPromotions(date = todayInArgentina()): Promise<IssuerPromotions[]> {
    const [promotions, shops] = await Promise.all([
      this.db.query<Promotion[]>(queries.PROMOTIONS, [null, date]),
      this.findShops(),
    ]);
    // Vienen de la mejor a la peor: los bancos quedan en ese mismo orden
    const byIssuer = new Map<string, IssuerPromotions>();
    for (const promotion of promotions) {
      const names = shops
        .filter((shop) =>
          shop.chainIds.some((id) => promotion.chainIds.includes(id)),
        )
        .map((shop) => shop.name);
      for (const issuer of promotion.issuers) {
        const found = byIssuer.get(issuer) ?? { issuer, promotions: [] };
        found.promotions.push({ ...promotion, shops: names });
        byIssuer.set(issuer, found);
      }
    }
    return [...byIssuer.values()];
  }

  async findCategories(text?: string): Promise<CategoryResult[]> {
    if (!text) {
      return this.db.query(queries.FEATURED_CATEGORIES, [queries.FEATURED]);
    }
    const words = toSearchWords(text).map((word) => `%${word}%`);
    if (words.length === 0) return [];
    return this.db.query(queries.SEARCH_CATEGORIES, [words]);
  }

  async compare(
    categoryId: number,
    options: ComparisonDto,
  ): Promise<Comparison> {
    const [found] = await this.db.query<
      { id: number; name: string; kind: CategoryKind }[]
    >(queries.CATEGORY_BY_ID, [categoryId]);
    if (!found) throw new NotFoundException('No encontramos esa categoría');
    const category = { id: found.id, name: found.name };
    const productId = options.productId ?? null;

    if (found.kind === 'consumable') {
      const rows = await this.db.query<
        (ComparedConsumable & { unit: ContentUnit; total: number })[]
      >(queries.COMPARE_CONSUMABLES, [
        categoryId,
        ...toParams(options),
        productId,
      ]);
      return {
        kind: 'consumable',
        category,
        total: rows[0]?.total ?? 0,
        unit: rows[0] ? UNIT_NAMES[rows[0].unit] : null,
        items: rows.map((row) => without(row, 'unit', 'total')),
      };
    }

    const rule = findSizeRule(category.name);
    const groups = rule
      ? await this.db.query<SizeCount[]>(queries.SIZE_GROUPS, [
          categoryId,
          productId,
          rule.pattern,
          rule.limits,
        ])
      : [];
    const size = chooseSize(groups, options.size, productId !== null);
    const [rows, repairs] = await Promise.all([
      this.db.query<(ComparedDurable & { total: number })[]>(
        queries.COMPARE_DURABLES,
        [
          categoryId,
          productId,
          rule?.pattern ?? null,
          rule?.limits ?? null,
          size,
        ],
      ),
      this.db.query<Repair[]>(queries.REPAIRS, [categoryId]),
    ]);
    return {
      kind: 'durable',
      category,
      total: rows[0]?.total ?? 0,
      sizes: groups.map((group) => ({
        id: group.size,
        label: rule?.labels[group.size] ?? '',
        products: group.products,
      })),
      size,
      items: rows.map((row) => without(row, 'total')),
      repairs,
    };
  }
}

interface SizeCount {
  size: number;
  products: number;
  isViewed: boolean;
}

// El tamaño que se pidió; si no, el del producto que se mira; y sin
// producto, el más común. Vacío: todos juntos.
function chooseSize(
  groups: SizeCount[],
  asked: number | undefined,
  hasProduct: boolean,
): number | null {
  if (asked === ALL_SIZES || groups.length === 0) return null;
  if (asked !== undefined) return asked;
  if (hasProduct) return groups.find((group) => group.isViewed)?.size ?? null;
  return groups.reduce((a, b) => (b.products > a.products ? b : a)).size;
}

// Una fila sin los datos que ya van en la respuesta
function without<T extends object, K extends keyof T>(
  row: T,
  ...keys: K[]
): Omit<T, K> {
  const copy: Partial<T> = { ...row };
  for (const key of keys) delete copy[key];
  return copy as Omit<T, K>;
}

function toParams({ lat, lng, km }: PlaceDto) {
  return [lat ?? null, lng ?? null, km];
}

// Las promos cambian a la medianoche de acá, no a la del servidor
function todayInArgentina(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  }).format(new Date());
}
