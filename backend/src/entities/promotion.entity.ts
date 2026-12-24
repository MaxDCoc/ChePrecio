// src/entities/promotion.entity.ts
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Chain } from './chain.entity';
import { numberTransformer } from './number.transformer';
import { PaymentMethod } from './payment-method.entity';
import { Source } from './source.entity';

export type CapPeriod = 'purchase' | 'day' | 'week' | 'month' | 'total';
export type PromotionChannel = 'store' | 'online' | 'both';

// Descuento, reintegro o cuotas según el medio de pago
@Entity('promotions')
@Unique('promotions_external_key', ['sourceId', 'externalId'])
@Check('promotions_percent_off_check', `percent_off > 0 AND percent_off <= 100`)
@Check('promotions_installments_check', `installments > 0`)
@Check('promotions_cap_cents_check', `cap_cents > 0`)
@Check('promotions_min_cents_check', `min_cents > 0`)
@Check(
  'promotions_cap_period_check',
  `cap_period IN ('purchase','day','week','month','total')`,
)
@Check('promotions_channel_check', `channel IN ('store','online','both')`)
@Check(
  'promotions_weekdays_check',
  `cardinality(weekdays) > 0 AND weekdays <@ '{1,2,3,4,5,6,7}'`,
)
@Check('promotions_dates_check', `valid_to >= valid_from`)
@Check(
  'promotions_benefit_check',
  `percent_off IS NOT NULL OR installments IS NOT NULL`,
)
export class Promotion {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'promotions_pkey',
  })
  id: string;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'promotions_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  // El identificador de la promo en su fuente
  @Column({ name: 'external_id', type: 'text' })
  externalId: string;

  @Column({ type: 'text' })
  title: string;

  @Column({
    name: 'percent_off',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: numberTransformer,
  })
  percentOff: number | null;

  @Column({ type: 'smallint', nullable: true })
  installments: number | null;

  @Column({ name: 'interest_free', type: 'boolean', nullable: true })
  interestFree: boolean | null;

  // Tope de reintegro. Vacío = la fuente no lo informa o no hay tope: ver terms
  @Column({
    name: 'cap_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  capCents: number | null;

  @Column({ name: 'cap_period', type: 'text', nullable: true })
  capPeriod: CapPeriod | null;

  @Column({
    name: 'min_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  minCents: number | null;

  // 1 = lunes ... 7 = domingo
  @Column({
    type: 'smallint',
    array: true,
    default: () => `'{1,2,3,4,5,6,7}'`,
  })
  weekdays: number[];

  @Column({ type: 'text', default: 'both' })
  channel: PromotionChannel;

  @Column({ name: 'valid_from', type: 'date', nullable: true })
  validFrom: string | null;

  @Column({ name: 'valid_to', type: 'date', nullable: true })
  validTo: string | null;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  // Texto legal original, para poder mostrar las condiciones
  @Column({ type: 'text', nullable: true })
  terms: string | null;

  // Para quién es, si no alcanza con tener la tarjeta. Completa "Solo..."
  @Column({ type: 'text', nullable: true })
  audience: string | null;

  @ManyToMany(() => Chain)
  @JoinTable({
    name: 'promotion_chains',
    joinColumn: {
      name: 'promotion_id',
      foreignKeyConstraintName: 'promotion_chains_promotion_id_fkey',
    },
    inverseJoinColumn: {
      name: 'chain_id',
      foreignKeyConstraintName: 'promotion_chains_chain_id_fkey',
    },
  })
  chains: Chain[];

  @ManyToMany(() => PaymentMethod)
  @JoinTable({
    name: 'promotion_payment_methods',
    joinColumn: {
      name: 'promotion_id',
      foreignKeyConstraintName: 'promotion_payment_methods_promotion_id_fkey',
    },
    inverseJoinColumn: {
      name: 'payment_method_id',
      foreignKeyConstraintName: 'promotion_payment_methods_method_id_fkey',
    },
  })
  paymentMethods: PaymentMethod[];
}
