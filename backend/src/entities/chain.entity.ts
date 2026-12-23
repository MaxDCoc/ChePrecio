// src/entities/chain.entity.ts
import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

// Una cadena es una marca de local: Vea, Disco y Jumbo son tres cadenas
// aunque pertenezcan a la misma empresa
@Entity('chains')
@Unique('chains_sepa_key', ['sepaComercio', 'sepaBandera'])
export class Chain {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'chains_pkey',
  })
  id: number;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'sepa_comercio', type: 'integer', nullable: true })
  sepaComercio: number | null;

  @Column({ name: 'sepa_bandera', type: 'integer', nullable: true })
  sepaBandera: number | null;
}
