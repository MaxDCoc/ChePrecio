// src/entities/brand.entity.ts
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('brands')
@Unique('brands_key_key', ['key'])
export class Brand {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'brands_pkey',
  })
  id: number;

  @Column({ type: 'text' })
  name: string;

  // El nombre en minúsculas y sin tildes: evita tener "Cañuelas" y "CANUELAS"
  @Column({ type: 'text' })
  key: string;
}
