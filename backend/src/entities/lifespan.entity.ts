// src/entities/lifespan.entity.ts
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
import { Source } from './source.entity';

// Cuántos años dura, según una fuente. Hay una fila por fuente:
// el rango que ve la persona sale de juntarlas.
@Entity('lifespans')
// Único (categoría, marca, modelo, fuente, año), contando el vacío como valor
@Index('lifespans_key', { synchronize: false })
@Check('lifespans_years_check', `years > 0`)
export class Lifespan {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'lifespans_pkey',
  })
  id: string;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'lifespans_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  @ManyToOne(() => Category, { nullable: false })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'lifespans_category_id_fkey',
  })
  category: Category;

  @Column({ name: 'category_id', type: 'integer' })
  categoryId: number;

  // Vacía = promedio de todas las marcas
  @ManyToOne(() => Brand, { nullable: true })
  @JoinColumn({
    name: 'brand_id',
    foreignKeyConstraintName: 'lifespans_brand_id_fkey',
  })
  brand: Brand | null;

  @Column({ name: 'brand_id', type: 'integer', nullable: true })
  brandId: number | null;

  @Column({ type: 'text', nullable: true })
  model: string | null;

  @Column({
    type: 'numeric',
    precision: 4,
    scale: 1,
    transformer: numberTransformer,
  })
  years: number;

  @Column({ name: 'sample_size', type: 'integer', nullable: true })
  sampleSize: number | null;

  @Column({ type: 'text', nullable: true })
  region: string | null;

  @Column({ name: 'study_year', type: 'smallint', nullable: true })
  studyYear: number | null;

  // Qué mide exactamente la fuente, para no comparar cosas distintas
  @Column({ type: 'text', nullable: true })
  notes: string | null;
}
