// src/entities/branch-shortage.entity.ts
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { Chain } from './chain.entity';
import { Product } from './product.entity';

// En qué sucursales no se puede comprar un producto, según la web de la cadena.
// El SEPA informa su precio igual: esos no se guardan.
@Entity('branch_shortages')
export class BranchShortage {
  @PrimaryColumn({
    name: 'chain_id',
    type: 'integer',
    primaryKeyConstraintName: 'branch_shortages_pkey',
  })
  chainId: number;

  @ManyToOne(() => Chain, { nullable: false })
  @JoinColumn({
    name: 'chain_id',
    foreignKeyConstraintName: 'branch_shortages_chain_id_fkey',
  })
  chain: Chain;

  @Index('branch_shortages_product_id_idx')
  @PrimaryColumn({
    name: 'product_id',
    type: 'bigint',
    primaryKeyConstraintName: 'branch_shortages_pkey',
  })
  productId: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'branch_shortages_product_id_fkey',
  })
  product: Product;

  @Column({ name: 'store_ids', type: 'integer', array: true })
  storeIds: number[];
}
