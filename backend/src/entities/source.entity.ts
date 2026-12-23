// src/entities/source.entity.ts
import { Check, Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export type SourceKind =
  | 'prices'
  | 'promos'
  | 'lifespan'
  | 'repairs'
  | 'catalog'
  | 'users';

// De dónde sale cada dato: SEPA, una tienda online, MODO, un estudio...
@Entity('sources')
@Unique('sources_name_key', ['name'])
@Check(
  'sources_kind_check',
  `kind IN ('prices','promos','lifespan','repairs','catalog','users')`,
)
export class Source {
  @PrimaryGeneratedColumn('identity', {
    type: 'smallint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'sources_pkey',
  })
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  kind: SourceKind;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  @Column({ type: 'text', nullable: true })
  license: string | null;
}
