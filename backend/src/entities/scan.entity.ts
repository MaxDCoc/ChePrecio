// src/entities/scan.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { numberTransformer } from './number.transformer';
import { Product } from './product.entity';
import { Store } from './store.entity';
import { User } from './user.entity';

export type ScanEntry = 'barcode' | 'photo' | 'search';

// Una consulta: por código de barras, por foto o por nombre
@Entity('scans')
@Index('scans_user', ['userId', 'scannedAt'])
@Check('scans_entry_check', `entry IN ('barcode','photo','search')`)
@Check('scans_price_cents_check', `price_cents > 0`)
export class Scan {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'scans_pkey' })
  id: string;

  // Vacío = consulta sin cuenta
  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'scans_user_id_fkey',
  })
  user: User | null;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => Product, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'scans_product_id_fkey',
  })
  product: Product | null;

  @Column({ name: 'product_id', type: 'bigint', nullable: true })
  productId: string | null;

  @ManyToOne(() => Store, { nullable: true })
  @JoinColumn({
    name: 'store_id',
    foreignKeyConstraintName: 'scans_store_id_fkey',
  })
  store: Store | null;

  @Column({ name: 'store_id', type: 'integer', nullable: true })
  storeId: number | null;

  @Column({ type: 'text' })
  entry: ScanEntry;

  // El precio que vio la persona, en centavos
  @Column({
    name: 'price_cents',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  priceCents: number | null;

  // Ruta de la foto en Supabase Storage
  @Column({ name: 'image_path', type: 'text', nullable: true })
  imagePath: string | null;

  // Lo que leyó la IA de la etiqueta, completo
  @Column({ name: 'ai_reading', type: 'jsonb', nullable: true })
  aiReading: Record<string, unknown> | null;

  @Column({ name: 'scanned_at', type: 'timestamptz', default: () => 'now()' })
  scannedAt: Date;
}
