// src/catalog/catalog.controller.ts
import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import {
  BarcodeDto,
  CategoryIdDto,
  ComparisonDto,
  FindCategoriesDto,
  PlaceDto,
  ProductIdDto,
  SearchDto,
} from './catalog.dto';
import { CatalogService } from './catalog.service';

// Los precios se cargan una vez por día: diez minutos de caché no atrasan nada
const CACHE = ['Cache-Control', 'public, max-age=600'] as const;

// Todo el catálogo es público: para comparar precios no hace falta una cuenta
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products')
  @Header(...CACHE)
  search(@Query() { search }: SearchDto) {
    return this.catalog.searchProducts(search);
  }

  @Get('products/barcode/:code')
  @Header(...CACHE)
  findByBarcode(@Param() { code }: BarcodeDto) {
    return this.catalog.findByBarcode(code);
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
