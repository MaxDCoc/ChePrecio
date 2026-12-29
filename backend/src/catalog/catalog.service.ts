// src/catalog/catalog.service.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ContentUnit } from '../entities';
import { isReference } from '../importers/lifespan/reference-years';
import { findContent } from '../importers/shared/content';
import { normalizeCode } from '../importers/shared/product-code';
import {
  ALL_SIZES,
  type AdvancedSearchDto,
  type BasketDto,
  type BranchesDto,
  type ComparisonDto,
  type DealsDto,
  type PlaceDto,
  type ProductListDto,
  type SearchOptionsDto,
} from './catalog.dto';
import * as queries from './catalog.queries';
import type {
  BasketShop,
  Branch,
  CategoryKind,
  CategoryResult,
  ComparedConsumable,
  ComparedDurable,
  Comparison,
  Deal,
  IssuerPromotions,
  ListedProduct,
  Offer,
  PaymentOptions,
  ProductDetail,
  ProductOffers,
  ProductResult,
  Promotion,
  Repair,
  SearchOptions,
  SearchPage,
  ShopBrand,
} from './catalog.types';
import { CLUBS, findClub } from './clubs';
import { todayInArgentina } from './dates';
import { LiveLookup } from './live-lookup';
import {
  anyMatch,
  searchOptions,
  searchPage,
  type WantedProducts,
} from './search.queries';
import {
  readBarcode,
  toAddressWords,
  toSearchTerms,
  toSearchWords,
} from './search-text';
import { issuerKind, type IssuerRow, removeRepeated } from './promotions';
import { findRepairAge } from './repair-ages';
import { type ChainRow, groupByBrand } from './shops';
import { findSizeRule } from './sizes';

// Sin ubicación: valen todas las cadenas
const ANYWHERE: PlaceDto = { km: 5 };

// Desde cuántos alcanza para elegir en una foto, y cuántos se muestran
const ENOUGH_CLOSEST = 3;
const MAX_CLOSEST = 12;

const UNIT_NAMES = { g: 'kg', ml: 'l', unit: 'unit', m: 'm' } as const;

@Injectable()
export class CatalogService {
  constructor(
    private readonly db: DataSource,
    private readonly live: LiveLookup,
  ) {}

  // Con el precio del lugar de cada uno: el mismo que ve al abrir el producto
  async searchNearby(text: string, place: PlaceDto): Promise<ListedProduct[]> {
    return this.withPrices(await this.searchProducts(text), place);
  }

  async withPrices(
    products: ProductResult[],
    place: PlaceDto,
  ): Promise<ListedProduct[]> {
    if (products.length === 0) return [];
    const ids = products.map((product) => product.id).join(',');
    return this.findProducts({ ids, ...place });
  }

  async searchProducts(text: string): Promise<ProductResult[]> {
    const code = readBarcode(text);
    if (code) return this.findCode<ProductResult>(queries.SEARCH_BY_CODE, code);
    const terms = toSearchTerms(text);
    if (terms.length === 0) return [];
    const run = ({ sql, params }: queries.Query) =>
      this.db.query<ProductResult[]>(sql, params);
    const found = await run(queries.searchProducts(terms));
    return found.length > 0 ? found : run(queries.searchSimilar(terms));
  }

  // Los que más se acercan a lo que se vio en una foto. Las búsquedas van de la
  // más precisa a la más amplia: se siguen probando hasta juntar algunos. En
  // cada una van primero los del tamaño que se leyó: "400 ml".
  async findClosest(
    searches: string[],
    sizeText: string | null = null,
  ): Promise<ProductResult[]> {
    const size = sizeText ? findContent(sizeText, 0, '') : null;
    const found = new Map<string, ProductResult>();
    const run = async (
      query: (terms: string[][]) => queries.Query,
      text = '',
    ) => {
      const terms = toSearchTerms(text);
      if (terms.length === 0) return;
      const { sql, params } = query(terms);
      const rows = await this.db.query<ProductResult[]>(sql, params);
      for (const row of rows) {
        if (!found.has(row.id)) found.set(row.id, row);
      }
    };
    for (const text of searches) {
      await run((terms) => queries.searchProducts(terms, size), text);
      if (found.size >= ENOUGH_CLOSEST) break;
    }
    if (found.size === 0) await run(queries.searchSimilar, searches[0]);
    return [...found.values()].slice(0, MAX_CLOSEST);
  }

  // Un código que se leyó de una foto: puede tener un número mal
  findUniversalCode(text: string): Promise<ProductResult[]> {
    const code = readBarcode(text);
    return code
      ? this.findCode<ProductResult>(queries.SEARCH_BY_CODE, code)
      : Promise.resolve([]);
  }

  // La búsqueda avanzada: con filtros, orden y el precio de los lugares elegidos
  async search(options: AdvancedSearchDto): Promise<SearchPage> {
    const wanted = await this.readWanted(options);
    if (!wanted)
      return { total: 0, isPartial: false, priceMarks: [], items: [] };
    const { sql, params } = searchPage(wanted, {
      lat: options.lat ?? null,
      lng: options.lng ?? null,
      km: options.km,
      chainIds: toIds(options.chains),
      storeIds: toIds(options.stores),
      where: options.where ?? null,
      onlyOffers: options.offers === 'yes',
      min: options.min ?? null,
      max: options.max ?? null,
      sort: options.sort,
      page: options.page,
    });
    const [page] = await this.db.query<SearchPage[]>(sql, params);
    return {
      ...page,
      priceMarks: page.priceMarks ?? [],
      items: page.items.map(({ offer, ...item }) => ({
        ...item,
        offer: offer && { ...offer, club: findClub(offer.text) },
      })),
    };
  }

  async findSearchOptions(options: SearchOptionsDto): Promise<SearchOptions> {
    const wanted = await this.readWanted(options);
    if (!wanted) return { departments: [], categories: [], brands: [] };
    const { sql, params } = searchOptions(wanted);
    const [found] = await this.db.query<SearchOptions[]>(sql, params);
    return found;
  }

  // Null si se buscó algo que no existe ni se parece a nada
  private async readWanted({
    search = '',
    department,
    categories,
    brands,
  }: SearchOptionsDto): Promise<WantedProducts | null> {
    const wanted: WantedProducts = {
      terms: [],
      ids: null,
      department: department ?? null,
      categoryIds: toIds(categories),
      brandIds: toIds(brands),
    };
    const idsOf = (found: ProductResult[]) =>
      found.length > 0
        ? { ...wanted, ids: found.map((product) => product.id) }
        : null;
    if (!search.trim()) return wanted;
    const code = readBarcode(search);
    if (code) return idsOf(await this.findCode(queries.SEARCH_BY_CODE, code));
    const terms = toSearchTerms(search);
    if (terms.length === 0) return null;
    const run = ({ sql, params }: queries.Query) =>
      this.db.query<ProductResult[]>(sql, params);
    if ((await run(anyMatch(terms))).length > 0) return { ...wanted, terms };
    return idsOf(await run(queries.searchSimilar(terms)));
  }

  // Si el código no está en la base, se pregunta en las tiendas online
  private async findCode<T extends object>(
    sql: string,
    code: string,
  ): Promise<T[]> {
    const read = () => this.db.query<T[]>(sql, [code]);
    const found = await read();
    if (found.length > 0) return found;
    return (await this.live.find(code)) ? read() : [];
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
    const [product] = await this.findCode<ProductDetail>(
      queries.PRODUCT_BY_CODE,
      normalizeCode(code) ?? '',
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
    const rows = await this.db.query<Omit<Offer, 'club'>[]>(
      queries.PRODUCT_OFFERS,
      [productId, ...toParams(place)],
    );
    const offers = rows.map((row) => ({
      ...row,
      club: findClub(row.offerText),
    }));
    const chainIds = [...new Set(offers.map((offer) => offer.chainId))];
    const promotions = await this.db.query<Promotion[]>(queries.PROMOTIONS, [
      chainIds,
      date,
    ]);
    return { offers, promotions: removeRepeated(promotions) };
  }

  findProducts({ ids, ...place }: ProductListDto): Promise<ListedProduct[]> {
    return this.db.query<ListedProduct[]>(queries.PRODUCTS_BY_ID, [
      ids.split(','),
      ...toParams(place),
    ]);
  }

  async findBasket({ items, ...place }: BasketDto): Promise<BasketShop[]> {
    // Si uno viene repetido, vale la última cantidad
    const quantities = new Map(
      items.split(',').map((item) => item.split(':') as [string, string]),
    );
    return this.db.query<BasketShop[]>(queries.BASKET, [
      [...quantities.keys()],
      ...toParams(place),
      [...quantities.values()],
    ]);
  }

  async findDeals({
    chains,
    departments,
    ...place
  }: DealsDto): Promise<Deal[]> {
    return this.db.query<Deal[]>(queries.DEALS, [
      chains?.split(',') ?? null,
      ...toParams(place),
      departments?.split(',') ?? null,
    ]);
  }

  async findShops(place: PlaceDto): Promise<ShopBrand[]> {
    return groupByBrand(
      await this.db.query<ChainRow[]>(queries.CHAINS, toParams(place)),
    );
  }

  async findBranches({
    search,
    chains,
    ids,
    ...place
  }: BranchesDto): Promise<Branch[]> {
    const words = search === undefined ? null : toAddressWords(search);
    if (words?.length === 0) return [];
    return this.db.query<Branch[]>(queries.BRANCHES, [
      ...toParams(place),
      chains?.split(',') ?? null,
      words?.map((word) => `% ${word}%`) ?? null,
      ids?.split(',') ?? null,
    ]);
  }

  async findPromotions(date = todayInArgentina()): Promise<IssuerPromotions[]> {
    const [promotions, chains, issuers] = await Promise.all([
      this.db.query<Promotion[]>(queries.PROMOTIONS, [null, date]),
      this.db.query<ChainRow[]>(queries.CHAINS, toParams(ANYWHERE)),
      this.findIssuers(date),
    ]);
    const shops = groupByBrand(chains);
    const kinds = new Map(issuers.map((row) => [row.name, issuerKind(row)]));
    // Vienen ordenadas: los bancos quedan en ese mismo orden
    const byIssuer = new Map<string, IssuerPromotions>();
    for (const promotion of removeRepeated(promotions)) {
      const names = shops
        .filter((shop) =>
          shop.chainIds.some((id) => promotion.chainIds.includes(id)),
        )
        .map((shop) => shop.name);
      for (const issuer of promotion.issuers) {
        const found = byIssuer.get(issuer) ?? {
          issuer,
          kind: kinds.get(issuer) ?? 'bank',
          promotions: [],
        };
        found.promotions.push({ ...promotion, shops: names });
        byIssuer.set(issuer, found);
      }
    }
    return [...byIssuer.values()];
  }

  // Para que cada uno marque las tarjetas y los clubes que tiene
  async findPaymentOptions(date = todayInArgentina()): Promise<PaymentOptions> {
    const issuers = await this.findIssuers(date);
    const namesOf = (kind: 'bank' | 'wallet') =>
      issuers.filter((row) => issuerKind(row) === kind).map((row) => row.name);
    return {
      banks: namesOf('bank'),
      wallets: namesOf('wallet'),
      clubs: Object.values(CLUBS),
    };
  }

  private findIssuers(date: string): Promise<IssuerRow[]> {
    return this.db.query<IssuerRow[]>(queries.ISSUERS, [date]);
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
        (ComparedConsumable & RowTotals & { unit: ContentUnit })[]
      >(queries.COMPARE_CONSUMABLES, [
        categoryId,
        ...toParams(options),
        productId,
      ]);
      return {
        kind: 'consumable',
        category,
        total: rows[0]?.total ?? 0,
        typicalCents: rows[0]?.typical ?? null,
        unit: rows[0] ? UNIT_NAMES[rows[0].unit] : null,
        items: rows.map((row) => without(row, 'unit', 'total', 'typical')),
      };
    }

    const rule = findSizeRule(category.name);
    const groups = rule
      ? await this.db.query<SizeCount[]>(queries.SIZE_GROUPS, [
          categoryId,
          ...toParams(options),
          productId,
          rule.pattern,
          rule.limits,
          rule.other?.pattern ?? null,
        ])
      : [];
    const size = chooseSize(groups, options.size, productId !== null);
    const [rows, repairs] = await Promise.all([
      this.db.query<
        (Omit<ComparedDurable, 'repairAge' | 'isReference'> & RowTotals)[]
      >(queries.COMPARE_DURABLES, [
        categoryId,
        ...toParams(options),
        productId,
        rule?.pattern ?? null,
        rule?.limits ?? null,
        rule?.other?.pattern ?? null,
        size,
      ]),
      this.db.query<Repair[]>(queries.REPAIRS, [categoryId]),
    ]);
    return {
      kind: 'durable',
      category,
      total: rows[0]?.total ?? 0,
      typicalCents: rows[0]?.typical ?? null,
      sizes: groups.map((group) => ({
        id: group.size,
        label: rule?.labels[group.size] ?? rule?.other?.label ?? '',
        products: group.products,
      })),
      size,
      items: rows.map((row) => ({
        ...without(row, 'total', 'typical'),
        isReference: isReference(row.sources),
        repairAge: findRepairAge(category.name, row.brand),
      })),
      repairs,
    };
  }
}

// Lo que es igual para toda la comparación viene repetido en cada fila
interface RowTotals {
  total: number;
  typical: number;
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

// "1,2,3"
const toIds = (list?: string) => list?.split(',').map(Number) ?? [];

function toParams({ lat, lng, km }: PlaceDto) {
  return [lat ?? null, lng ?? null, km];
}
