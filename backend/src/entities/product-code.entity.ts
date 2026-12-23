// src/entities/product-code.entity.ts
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Chain } from './chain.entity';
import { Product } from './product.entity';

// Código de barras → producto
@Entity('product_codes')
// Único (código, cadena), contando el vacío como un valor más
@Index('product_codes_code_key', { synchronize: false })
@Index('product_codes_product', ['productId'])
export class ProductCode {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'product_codes_pkey',
  })
  id: string;

  // Sin ceros a la izquierda
  @Column({ type: 'text' })
  code: string;

  // Vacío = código universal. Con cadena = código interno, que otra cadena
  // puede usar para un producto distinto.
  @ManyToOne(() => Chain, { nullable: true })
  @JoinColumn({
    name: 'chain_id',
    foreignKeyConstraintName: 'product_codes_chain_id_fkey',
  })
  chain: Chain | null;

  @Column({ name: 'chain_id', type: 'integer', nullable: true })
  chainId: number | null;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'product_codes_product_id_fkey',
  })
  product: Product;

  @Column({ name: 'product_id', type: 'bigint' })
  productId: string;
}
