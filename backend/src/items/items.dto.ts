// src/items/items.dto.ts
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import type { EndReason, ItemInput } from './items.types';

const MAX_INTEGER = 2_147_483_647;

class EndDto {
  @IsInt()
  @Min(1950)
  @Max(2100)
  year: number;

  @IsIn(['broken', 'sold', 'given', 'lost', 'replaced'])
  reason: EndReason;
}

export class ItemDto implements ItemInput {
  @IsOptional()
  @Matches(/^\d{1,18}$/)
  productId?: string | null;

  // Sin el producto, hay que decir qué es
  @ValidateIf((item: ItemInput) => !item.productId)
  @IsInt()
  @IsPositive()
  @Max(MAX_INTEGER)
  categoryId?: number | null;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(MAX_INTEGER)
  brandId?: number | null;

  @IsInt()
  @Min(0)
  @Max(60 * 12)
  months: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => EndDto)
  end?: EndDto | null;
}

export class ItemIdDto {
  @IsUUID()
  id: string;
}
