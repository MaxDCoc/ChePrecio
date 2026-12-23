// src/entities/durability-score.entity.ts
import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Brand } from './brand.entity';
import { Category } from './category.entity';
import { numberTransformer } from './number.transformer';
import { Source } from './source.entity';

// Puntaje oficial de durabilidad de un modelo, de 0 a 10. No son años.
@Entity('durability_scores')
@Unique('durability_scores_key', ['categoryId', 'brandId', 'model', 'sourceId'])
@Check(
  'durability_scores_range_check',
  `score BETWEEN 0 AND 10 AND reliability BETWEEN 0 AND 10 AND repairability BETWEEN 0 AND 10`,
)
export class DurabilityScore {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'durability_scores_pkey',
  })
  id: number;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'durability_scores_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  @ManyToOne(() => Category, { nullable: false })
  @JoinColumn({
    name: 'category_id',
    foreignKeyConstraintName: 'durability_scores_category_id_fkey',
  })
  category: Category;

  @Column({ name: 'category_id', type: 'integer' })
  categoryId: number;

  @ManyToOne(() => Brand, { nullable: false })
  @JoinColumn({
    name: 'brand_id',
    foreignKeyConstraintName: 'durability_scores_brand_id_fkey',
  })
  brand: Brand;

  @Column({ name: 'brand_id', type: 'integer' })
  brandId: number;

  // Código del modelo que se vende en Francia
  @Column({ type: 'text' })
  model: string;

  // El puntaje final, que combina los dos de abajo
  @Column({
    type: 'numeric',
    precision: 3,
    scale: 1,
    transformer: numberTransformer,
  })
  score: number;

  // Qué tan fiable es
  @Column({
    type: 'numeric',
    precision: 3,
    scale: 1,
    transformer: numberTransformer,
  })
  reliability: number;

  // Qué tan fácil es arreglarlo
  @Column({
    type: 'numeric',
    precision: 3,
    scale: 1,
    transformer: numberTransformer,
  })
  repairability: number;
}
