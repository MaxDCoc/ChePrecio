// src/entities/price.entity.ts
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
import { Source } from './source.entity';
import { StoreGroup } from './store-group.entity';

// Un precio de un producto en un grupo de sucursales.
// valid_to vacío = vigente. El historial guarda solo las sucursales que
// cambiaron: una sucursal tiene su precio vigente desde valid_from o desde
// el día siguiente a su último precio cerrado, lo que sea más nuevo.
@Entity('prices')
// Trae el precio adentro (INCLUDE), que TypeORM no sabe escribir: está en la
// migración FasterPrices
@Index('prices_current', { synchronize: false })
@Index('prices_history', ['productId', 'validFrom'], {
  where: 'valid_to IS NOT NULL',
})
@Index('prices_group', ['groupId'])
@Check('prices_list_cents_check', `list_cents > 0`)
@Check('prices_promo1_cents_check', `promo1_cents > 0`)
@Check('prices_promo2_cents_check', `promo2_cents > 0`)
@Check('prices_dates_check', `valid_to >= valid_from`)
export class Price {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'prices_pkey',
  })
  id: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'prices_product_id_fkey',
  })
  product: Product;

  @Column({ name: 'product_id', type: 'bigint' })
  productId: string;

  @ManyToOne(() => StoreGroup, { nullable: false })
  @JoinColumn({
    name: 'group_id',
    foreignKeyConstraintName: 'prices_group_id_fkey',
  })
  group: StoreGroup;

  @Column({ name: 'group_id', type: 'integer' })
  groupId: number;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'prices_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  // Precio de lista en centavos: $1250,50 → 125050
  @Column({
    name: 'list_cents',
    type: 'bigint',
    transformer: numberTransformer,
  })
  listCents: number;

  // Promos de la propia cadena, por unidad ("2x1", "20% con tarjeta del súper")
  @Column({
    name: 'promo1_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  promo1Cents: number | null;

  @Column({ name: 'promo1_text', type: 'text', nullable: true })
  promo1Text: string | null;

  @Column({
    name: 'promo2_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  promo2Cents: number | null;

  @Column({ name: 'promo2_text', type: 'text', nullable: true })
  promo2Text: string | null;

  // Solo tiendas online: enlace al producto y última vez que se consultó
  @Column({ type: 'text', nullable: true })
  url: string | null;

  @Column({ name: 'valid_from', type: 'date' })
  validFrom: string;

  @Column({ name: 'valid_to', type: 'date', nullable: true })
  validTo: string | null;

  @Column({ name: 'checked_at', type: 'timestamptz', nullable: true })
  checkedAt: Date | null;
}
