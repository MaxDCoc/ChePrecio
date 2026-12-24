// src/account/account.dto.ts
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  Max,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import type { Department } from '../catalog/catalog.types';
import type {
  SavedAppearance,
  SavedFavorite,
  SavedItem,
  UserSettings,
} from './account.types';

const ID = /^\d{1,18}$/;
// $ 100 mil millones: más que cualquier cosa que se venda
const MAX_CENTS = 1e13;
const MAX_ITEMS = 60;

class FavoriteDto implements SavedFavorite {
  @Matches(ID)
  id: string;

  @IsInt()
  @IsPositive()
  @Max(MAX_CENTS)
  cents: number;

  @IsISO8601({ strict: true })
  savedAt: string;

  @ValidateIf((favorite: SavedFavorite) => favorite.targetCents !== null)
  @IsInt()
  @IsPositive()
  @Max(MAX_CENTS)
  targetCents: number | null;
}

class ItemDto implements SavedItem {
  @Matches(ID)
  id: string;

  @IsInt()
  @IsPositive()
  @Max(99)
  quantity: number;
}

class AppearanceDto implements SavedAppearance {
  @IsIn(['light', 'dark', 'auto'])
  mode: SavedAppearance['mode'];

  @Matches(/^\w{1,20}$/)
  light: string;

  @Matches(/^\w{1,20}$/)
  dark: string;
}

// Solo llega lo que cambió: lo demás queda como estaba
export class SettingsDto implements UserSettings {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  payments?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @Matches(/^[a-z]{1,20}$/, { each: true })
  interests?: Department[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => FavoriteDto)
  favorites?: FavoriteDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  basket?: ItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => AppearanceDto)
  appearance?: AppearanceDto;
}
