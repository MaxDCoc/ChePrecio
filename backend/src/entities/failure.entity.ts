// src/entities/failure.entity.ts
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
import { Source } from './source.entity';

// Qué se rompe y cuántas veces se pudo arreglar
@Entity('failures')
// Único (categoría, marca, falla, fuente), contando el vacío como valor
@Index('failures_key', { synchronize: false })
@Check('failures_cases_check', `cases > 0`)
@Check('failures_repaired_check', `repaired BETWEEN 0 AND cases`)
export class Failure {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'failures_pkey',
  })
  id: string;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'failures_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  @ManyToOne(() => Category, { nullable: false })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'failures_category_id_fkey',
  })
  category: Category;

  @Column({ name: 'category_id', type: 'integer' })
  categoryId: number;

  // Vacía = todas las marcas
  @ManyToOne(() => Brand, { nullable: true })
  @JoinColumn({
    name: 'brand_id',
    foreignKeyConstraintName: 'failures_brand_id_fkey',
  })
  brand: Brand | null;

  @Column({ name: 'brand_id', type: 'integer', nullable: true })
  brandId: number | null;

  @Column({ type: 'text' })
  fault: string;

  @Column({ type: 'integer' })
  cases: number;

  @Column({ type: 'integer' })
  repaired: number;
}
