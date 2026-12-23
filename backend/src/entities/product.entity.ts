// src/entities/product.entity.ts
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Brand } from './brand.entity';
import { Category } from './category.entity';
import { numberTransformer } from './number.transformer';

export type ContentUnit = 'ml' | 'g' | 'unit' | 'm';

@Entity('products')
@Index('products_category', ['categoryId', 'brandId'])
@Index('products_brand', ['brandId'])
// Búsqueda por nombre sin importar acentos (extensión pg_trgm)
@Index('products_name_search', { synchronize: false })
@Check('products_content_amount_check', `content_amount > 0`)
@Check('products_content_unit_check', `content_unit IN ('ml','g','unit','m')`)
@Check(
  'products_category_is_estimated_check',
  `category_id IS NOT NULL OR NOT category_is_estimated`,
)
export class Product {
  // Los id bigint llegan como texto; no hace falta convertirlos
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'products_pkey',
  })
  id: string;

  @Column({ type: 'text' })
  name: string;

  // Cómo lo llama el SEPA ("GALL OREO X118"), si "name" es otro
  @Column({ name: 'sepa_name', type: 'text', nullable: true })
  sepaName: string | null;

  @ManyToOne(() => Brand, { nullable: true })
  @JoinColumn({
    name: 'brand_id',
    foreignKeyConstraintName: 'products_brand_id_fkey',
  })
  brand: Brand | null;

  @Column({ name: 'brand_id', type: 'integer', nullable: true })
  brandId: number | null;

  @ManyToOne(() => Category, { nullable: true })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'products_category_id_fkey',
  })
  category: Category | null;

  @Column({ name: 'category_id', type: 'integer', nullable: true })
  categoryId: number | null;

  // La categoría se dedujo del nombre: puede estar mal
  @Column({ name: 'category_is_estimated', type: 'boolean', default: false })
  categoryIsEstimated: boolean;

  @Column({ type: 'text', nullable: true })
  model: string | null;

  // Contenido del envase: con esto se calcula el precio por litro o kilo
  @Column({
    name: 'content_amount',
    type: 'numeric',
    nullable: true,
    transformer: numberTransformer,
  })
  contentAmount: number | null;

  @Column({ name: 'content_unit', type: 'text', nullable: true })
  contentUnit: ContentUnit | null;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
