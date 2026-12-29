// src/entities/index.ts
import { AppError } from './app-error.entity';
import { BranchShortage } from './branch-shortage.entity';
import { Brand } from './brand.entity';
import { Category } from './category.entity';
import { Chain } from './chain.entity';
import { Deal } from './deal.entity';
import { DurabilityScore } from './durability-score.entity';
import { Failure } from './failure.entity';
import { ImportRun } from './import-run.entity';
import { ItemCheck } from './item-check.entity';
import { Lifespan } from './lifespan.entity';
import { OwnedItem } from './owned-item.entity';
import { PaymentMethod } from './payment-method.entity';
import { Price } from './price.entity';
import { ProductCode } from './product-code.entity';
import { ProductSummary } from './product-summary.entity';
import { Product } from './product.entity';
import { Promotion } from './promotion.entity';
import { Scan } from './scan.entity';
import { Source } from './source.entity';
import { StoreGroup } from './store-group.entity';
import { Store } from './store.entity';
import { User } from './user.entity';
import { UserSettings } from './user-settings.entity';

export * from './app-error.entity';
export * from './branch-shortage.entity';
export * from './brand.entity';
export * from './category.entity';
export * from './chain.entity';
export * from './deal.entity';
export * from './durability-score.entity';
export * from './failure.entity';
export * from './import-run.entity';
export * from './item-check.entity';
export * from './lifespan.entity';
export * from './owned-item.entity';
export * from './payment-method.entity';
export * from './price.entity';
export * from './product-code.entity';
export * from './product-summary.entity';
export * from './product.entity';
export * from './promotion.entity';
export * from './scan.entity';
export * from './source.entity';
export * from './store-group.entity';
export * from './store.entity';
export * from './user.entity';
export * from './user-settings.entity';

// Lista única: la usan la app, el CLI de migraciones y los scripts
export const ENTITIES = [
  AppError,
  BranchShortage,
  Brand,
  Category,
  Chain,
  Deal,
  DurabilityScore,
  Failure,
  ImportRun,
  ItemCheck,
  Lifespan,
  OwnedItem,
  PaymentMethod,
  Price,
  ProductCode,
  Product,
  ProductSummary,
  Promotion,
  Scan,
  Source,
  StoreGroup,
  Store,
  User,
  UserSettings,
];
