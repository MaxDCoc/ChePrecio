// src/entities/owned-item.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Brand } from './brand.entity';
import { Category } from './category.entity';
import { numberTransformer } from './number.transformer';
import { Product } from './product.entity';
import { User } from './user.entity';

export type EndReason = 'broken' | 'sold' | 'given' | 'lost' | 'replaced';

// "Mis cosas": lo que compró cada persona y cuánto le duró
@Entity('owned_items')
@Index('owned_items_user', ['userId'])
@Index('owned_items_product', ['productId'])
@Index('owned_items_category', ['categoryId', 'brandId'])
@Check('owned_items_price_cents_check', `price_cents > 0`)
@Check(
  'owned_items_end_reason_check',
  `end_reason IN ('broken','sold','given','lost','replaced')`,
)
@Check('owned_items_dates_check', `ended_on >= bought_on`)
@Check('owned_items_ended_check', `(ended_on IS NULL) = (end_reason IS NULL)`)
export class OwnedItem {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'owned_items_pkey',
  })
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'owned_items_user_id_fkey',
  })
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  // Qué es: "Lavarropas"
  @ManyToOne(() => Category, { nullable: false })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'owned_items_category_id_fkey',
  })
  category: Category;

  @Column({ name: 'category_id', type: 'integer' })
  categoryId: number;

  // Vacía: no se acuerda
  @ManyToOne(() => Brand, { nullable: true })
  @JoinColumn({
    name: 'brand_id',
    foreignKeyConstraintName: 'owned_items_brand_id_fkey',
  })
  brand: Brand | null;

  @Column({ name: 'brand_id', type: 'integer', nullable: true })
  brandId: number | null;

  // El modelo exacto, si todavía está en el catálogo
  @ManyToOne(() => Product, { nullable: true })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'owned_items_product_id_fkey',
  })
  product: Product | null;

  @Column({ name: 'product_id', type: 'bigint', nullable: true })
  productId: string | null;

  @Column({
    name: 'price_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  priceCents: number | null;

  @Column({ name: 'bought_on', type: 'date' })
  boughtOn: string;

  @Column({ name: 'warranty_until', type: 'date', nullable: true })
  warrantyUntil: string | null;

  // Ruta de la factura en Supabase Storage
  @Column({ name: 'receipt_path', type: 'text', nullable: true })
  receiptPath: string | null;

  // Cuándo y por qué se dejó de usar. Vacíos = lo sigue usando.
  @Column({ name: 'ended_on', type: 'date', nullable: true })
  endedOn: string | null;

  @Column({ name: 'end_reason', type: 'text', nullable: true })
  endReason: EndReason | null;
}
