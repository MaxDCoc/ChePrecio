// src/entities/deal.entity.ts
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { numberTransformer } from './number.transformer';
import { Product } from './product.entity';
import { StoreGroup } from './store-group.entity';

// Un producto rebajado de verdad en un grupo de sucursales. Se calcula al
// final de cada carga, para que el inicio de la app abra al instante.
@Entity('deals')
export class Deal {
  @PrimaryColumn({
    name: 'product_id',
    type: 'bigint',
    primaryKeyConstraintName: 'deals_pkey',
  })
  productId: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'deals_product_id_fkey',
  })
  product: Product;

  @Index('deals_group_id_idx')
  @PrimaryColumn({
    name: 'group_id',
    type: 'integer',
    primaryKeyConstraintName: 'deals_pkey',
  })
  groupId: number;

  @ManyToOne(() => StoreGroup, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'group_id',
    foreignKeyConstraintName: 'deals_group_id_fkey',
  })
  group: StoreGroup;

  @Column({ type: 'bigint', transformer: numberTransformer })
  cents: number;

  // Con qué se compara: lo más bajo entre el precio de lista de la tienda y
  // lo que el producto sale normalmente en todas
  @Column({ name: 'was_cents', type: 'bigint', transformer: numberTransformer })
  wasCents: number;

  @Column({ type: 'smallint' })
  percent: number;
}
