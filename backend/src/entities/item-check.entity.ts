// src/entities/item-check.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { OwnedItem } from './owned-item.entity';

export type ItemStatus = 'ok' | 'faulty' | 'stopped';

// Cada respuesta a "¿sigue andando?"
@Entity('item_checks')
@Index('item_checks_item', ['itemId'])
@Check('item_checks_status_check', `status IN ('ok','faulty','stopped')`)
export class ItemCheck {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'item_checks_pkey',
  })
  id: string;

  @ManyToOne(() => OwnedItem, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'item_id',
    foreignKeyConstraintName: 'item_checks_item_id_fkey',
  })
  item: OwnedItem;

  @Column({ name: 'item_id', type: 'uuid' })
  itemId: string;

  @Column({ type: 'text' })
  status: ItemStatus;

  @Column({ type: 'text', nullable: true })
  fault: string | null;

  @Column({ name: 'checked_on', type: 'date', default: () => 'now()' })
  checkedOn: string;
}
