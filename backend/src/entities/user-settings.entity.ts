// src/entities/user-settings.entity.ts
import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import type { UserSettings as Settings } from '../account/account.types';
import { User } from './user.entity';

// Lo que cada uno eligió: sus tarjetas, qué quiere ver, favoritos y lista
@Entity('user_settings')
export class UserSettings {
  @PrimaryColumn({
    name: 'user_id',
    type: 'uuid',
    primaryKeyConstraintName: 'user_settings_pkey',
  })
  userId: string;

  @OneToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'user_settings_user_id_fkey',
  })
  user: User;

  @Column({ type: 'jsonb' })
  data: Settings;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'now()' })
  updatedAt: Date;
}
