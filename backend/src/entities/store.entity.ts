// src/entities/store.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Chain } from './chain.entity';

// Una sucursal, o la tienda online de la cadena
@Entity('stores')
@Unique('stores_sepa_key', ['chainId', 'sepaSucursal'])
@Index('stores_position', ['lat', 'lng'])
@Check('stores_lat_check', `lat BETWEEN -90 AND 90`)
@Check('stores_lng_check', `lng BETWEEN -180 AND 180`)
@Check(
  'stores_delivery_check',
  `delivery_km IS NULL OR (is_online AND delivery_km > 0
    AND lat IS NOT NULL AND lng IS NOT NULL)`,
)
export class Store {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'stores_pkey',
  })
  id: number;

  @ManyToOne(() => Chain, { nullable: false })
  @JoinColumn({
    name: 'chain_id',
    foreignKeyConstraintName: 'stores_chain_id_fkey',
  })
  chain: Chain;

  @Column({ name: 'chain_id', type: 'integer' })
  chainId: number;

  @Column({ name: 'sepa_sucursal', type: 'integer', nullable: true })
  sepaSucursal: number | null;

  @Column({ type: 'text' })
  name: string;

  @Column({ name: 'is_online', type: 'boolean', default: false })
  isOnline: boolean;

  @Column({ type: 'text', nullable: true })
  address: string | null;

  @Column({ type: 'text', nullable: true })
  locality: string | null;

  // Código ISO de la provincia, como lo informa SEPA: "AR-B", "AR-C"...
  @Column({ type: 'text', nullable: true })
  province: string | null;

  @Column({ type: 'double precision', nullable: true })
  lat: number | null;

  @Column({ type: 'double precision', nullable: true })
  lng: number | null;

  // Solo las tiendas online que entregan en una zona: a cuántos kilómetros de
  // lat y lng llegan. Vacío: a todo el país.
  @Column({ name: 'delivery_km', type: 'real', nullable: true })
  deliveryKm: number | null;
}
