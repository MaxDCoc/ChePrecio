// src/entities/product-summary.entity.ts
import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { numberTransformer } from './number.transformer';
import { Product } from './product.entity';

// Un resumen de los precios vigentes de cada producto. Se calcula al final
// de cada carga, para no recorrer un millón de precios en cada búsqueda.
@Entity('product_summaries')
export class ProductSummary {
  @PrimaryColumn({
    name: 'product_id',
    type: 'bigint',
    primaryKeyConstraintName: 'product_summaries_pkey',
  })
  productId: string;

  @OneToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'product_summaries_product_id_fkey',
  })
  product: Product;

  // En cuántas sucursales y tiendas online se vende
  @Column({ type: 'integer' })
  places: number;

  // El precio más bajo, sin contar los mal cargados
  @Column({ type: 'bigint', transformer: numberTransformer })
  cents: number;

  // El precio del medio: menos del 25% de esto es un precio mal cargado
  @Column({
    name: 'usual_cents',
    type: 'bigint',
    transformer: numberTransformer,
  })
  usualCents: number;
}
