// src/entities/store-group.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

// Una lista de sucursales que cobran lo mismo. Muchos productos comparten
// la misma lista, así que se guarda una sola vez.
@Entity('store_groups')
@Unique('store_groups_fingerprint_key', ['fingerprint'])
// GIN, para encontrar los grupos de unas sucursales: TypeORM no lo sabe crear
@Index('store_groups_stores', { synchronize: false })
@Check('store_groups_store_ids_check', `cardinality(store_ids) > 0`)
export class StoreGroup {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'store_groups_pkey',
  })
  id: number;

  // md5 de los id ordenados y separados por coma
  @Column({ type: 'uuid' })
  fingerprint: string;

  // Para unir con las sucursales: JOIN stores s ON s.id = ANY(g.store_ids)
  @Column({ name: 'store_ids', type: 'integer', array: true })
  storeIds: number[];
}
