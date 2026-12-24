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
import { numberTransformer } from './number.transformer';
import { Product } from './product.entity';
import { User } from './user.entity';

export type EndReason = 'broken' | 'sold' | 'given' | 'lost' | 'replaced';

// "Mis cosas": lo que compró cada persona y cuánto le duró
@Entity('owned_items')
@Index('owned_items_user', ['userId'])
@Index('owned_items_product', ['productId'])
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

  @ManyToOne(() => Product, { nullable: false })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'owned_items_product_id_fkey',
  })
  product: Product;

  @Column({ name: 'product_id', type: 'bigint' })
  productId: string;

  @Column({
    name: 'price_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  priceCents: number | null;

  @Column({ name: 'bought_on', type: 'date' })
  boughtOn: string;

  // Solo se acuerda los años: las fechas van a la mitad de cada uno
  @Column({ name: 'only_years', type: 'boolean', default: false })
  onlyYears: boolean;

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
