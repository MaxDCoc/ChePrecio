// src/entities/category.entity.ts
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

// consumable → se compara por litro, kilo o unidad
// durable → se compara por año de uso
export type CategoryKind = 'consumable' | 'durable';

@Entity('categories')
@Unique('categories_name_key', ['name'])
@Check('categories_kind_check', `kind IN ('consumable','durable')`)
export class Category {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'categories_pkey',
  })
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  kind: CategoryKind;
}
