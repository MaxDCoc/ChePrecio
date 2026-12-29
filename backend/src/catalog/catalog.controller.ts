// src/catalog/catalog.controller.ts
import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import {
  AdvancedSearchDto,
  BarcodeDto,
  BasketDto,
  BranchesDto,
  CategoryIdDto,
  ComparisonDto,
  DealsDto,
  FindCategoriesDto,
  PlaceDto,
  ProductIdDto,
  ProductListDto,
  SearchDto,
  SearchOptionsDto,
} from './catalog.dto';
import { Cost } from '../limits/cost.decorator';
import { CatalogService } from './catalog.service';

// Los precios se cargan una vez por día: diez minutos de caché no atrasan nada
const CACHE = ['Cache-Control', 'public, max-age=600'] as const;

// Todo el catálogo es público: para comparar precios no hace falta una cuenta
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products')
  @Header(...CACHE)
  search(@Query() { search, ...place }: SearchDto) {
    return this.catalog.searchNearby(search, place);
  }

  // Si no lo tenemos, se pregunta en unas veinte tiendas: cuenta por diez
  @Get('products/barcode/:code')
  @Cost(10)
  @Header(...CACHE)
  findByBarcode(@Param() { code }: BarcodeDto) {
    return this.catalog.findByBarcode(code);
  }

  // La búsqueda avanzada: los resultados y con qué seguir filtrando
  @Get('search')
  @Header(...CACHE)
  searchWithFilters(@Query() options: AdvancedSearchDto) {
    return this.catalog.search(options);
  }

  @Get('search/options')
  @Header(...CACHE)
  findSearchOptions(@Query() options: SearchOptionsDto) {
    return this.catalog.findSearchOptions(options);
  }

  // Los precios de hoy de una lista: los favoritos, lo que se miró
  @Get('products/list')
  @Header(...CACHE)
  findList(@Query() options: ProductListDto) {
    return this.catalog.findProducts(options);
  }

  @Get('products/:id')
  @Header(...CACHE)
  findProduct(@Param() { id }: ProductIdDto) {
    return this.catalog.findProduct(id);
  }

  // ¿Dónde está más barato?
  @Get('products/:id/offers')
  @Header(...CACHE)
  findOffers(@Param() { id }: ProductIdDto, @Query() place: PlaceDto) {
    return this.catalog.findOffers(id, place);
  }

  // Cuánto sale la lista entera en cada lugar
  @Get('basket')
  @Header(...CACHE)
  findBasket(@Query() options: BasketDto) {
    return this.catalog.findBasket(options);
  }

  // Lo más rebajado, cerca y online
  @Get('deals')
  @Header(...CACHE)
  findDeals(@Query() options: DealsDto) {
    return this.catalog.findDeals(options);
  }

  @Get('shops')
  @Header(...CACHE)
  findShops(@Query() place: PlaceDto) {
    return this.catalog.findShops(place);
  }

  @Get('branches')
  @Header(...CACHE)
  findBranches(@Query() options: BranchesDto) {
    return this.catalog.findBranches(options);
  }

  // Con qué conviene pagar hoy
  @Get('promotions/today')
  @Header(...CACHE)
  findPromotions() {
    return this.catalog.findPromotions();
  }

  @Get('payment-options')
  @Header(...CACHE)
  findPaymentOptions() {
    return this.catalog.findPaymentOptions();
  }

  // Sin búsqueda, las más vendidas
  @Get('categories')
  @Header(...CACHE)
  findCategories(@Query() { search }: FindCategoriesDto) {
    return this.catalog.findCategories(search);
  }

  // ¿Cuál me conviene?
  @Get('categories/:id/comparison')
  @Header(...CACHE)
  compare(@Param() { id }: CategoryIdDto, @Query() options: ComparisonDto) {
    return this.catalog.compare(id, options);
  }
}
