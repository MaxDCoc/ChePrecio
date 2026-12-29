// src/catalog/catalog.dto.ts
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import type { Department, SearchSort } from './catalog.types';

// "1,2,3"
const IDS = /^\d{1,9}(,\d{1,9}){0,49}$/;

// Para comparar todos los tamaños juntos
export const ALL_SIZES = -1;

export class FindCategoriesDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  search?: string;
}

export class ProductIdDto {
  @Matches(/^\d{1,18}$/)
  id: string;
}

export class BarcodeDto {
  @Matches(/^\d{6,14}$/)
  code: string;
}

export class CategoryIdDto {
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(2_147_483_647)
  id: number;
}

// Sin ubicación solo se muestran las tiendas online. Latitud y longitud van
// juntas: si llega una sola, es un error.
export class PlaceDto {
  @ValidateIf((place: PlaceDto) => place.lat != null || place.lng != null)
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ValidateIf((place: PlaceDto) => place.lat != null || place.lng != null)
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @Type(() => Number)
  @IsNumber()
  @Min(0.5)
  @Max(50)
  km: number = 5;
}

export class SearchDto extends PlaceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  search: string;
}

export class DealsDto extends PlaceDto {
  // Las ofertas de unas cadenas: "1,2,3"
  @IsOptional()
  @Matches(IDS)
  chains?: string;

  // Los rubros que le interesan a la persona: van primero
  @IsOptional()
  @Matches(/^[a-z]{1,20}(,[a-z]{1,20}){0,19}$/)
  departments?: string;
}

// La búsqueda avanzada. Todo es opcional: sin nada, lo que más se vende.
export class SearchOptionsDto extends PlaceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  search?: string;

  @IsOptional()
  @Matches(/^[a-z]{1,20}$/)
  department?: Department;

  @IsOptional()
  @Matches(IDS)
  categories?: string;

  @IsOptional()
  @Matches(IDS)
  brands?: string;
}

const SORTS: SearchSort[] = [
  'relevant',
  'sold',
  'discount',
  'lessDiscount',
  'cheap',
  'expensive',
  'unit',
  'name',
];

export class AdvancedSearchDto extends SearchOptionsDto {
  @IsOptional()
  @Matches(IDS)
  chains?: string;

  // Unas sucursales en particular: valen aunque queden lejos
  @IsOptional()
  @Matches(IDS)
  stores?: string;

  // Solo locales cerca, o solo tiendas online
  @IsOptional()
  @IsIn(['near', 'online'])
  where?: 'near' | 'online';

  @IsOptional()
  @IsIn(['yes'])
  offers?: 'yes';

  // En centavos
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1e12)
  min?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1e12)
  max?: number;

  @IsIn(SORTS)
  sort: SearchSort = 'relevant';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(70)
  page: number = 1;
}

// Las sucursales de cerca, o las que coinciden con una dirección
export class BranchesDto extends PlaceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  search?: string;

  @IsOptional()
  @Matches(IDS)
  chains?: string;

  // Unas en particular, para saber cómo se llaman
  @IsOptional()
  @Matches(IDS)
  ids?: string;
}

export class ProductListDto extends PlaceDto {
  // "12,34"
  @Matches(/^\d{1,18}(,\d{1,18}){0,59}$/)
  ids: string;
}

export class BasketDto extends PlaceDto {
  // El producto y cuántos: "12:2,34:1"
  @Matches(/^\d{1,18}:\d{1,2}(,\d{1,18}:\d{1,2}){0,59}$/)
  items: string;
}

export class ComparisonDto extends PlaceDto {
  // El producto que se está mirando: sale siempre, con su puesto
  @IsOptional()
  @Matches(/^\d{1,18}$/)
  productId?: string;

  // Uno de los grupos de tamaño que devuelve la comparación
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(ALL_SIZES)
  @Max(9)
  size?: number;
}
