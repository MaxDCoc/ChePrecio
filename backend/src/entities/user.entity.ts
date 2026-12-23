// src/entities/user.entity.ts
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { PaymentMethod } from './payment-method.entity';

// El ingreso y la contraseña los maneja Supabase Auth.
// Acá solo va lo que necesita ChePrecio.
@Entity('users')
@Unique('users_email_key', ['email'])
export class User {
  // El mismo id que da Supabase Auth (el "sub" del token)
  @PrimaryColumn({ type: 'uuid', primaryKeyConstraintName: 'users_pkey' })
  id: string;

  @Column({ type: 'text' })
  email: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  // Con qué paga, para calcular el precio final
  @ManyToMany(() => PaymentMethod)
  @JoinTable({
    name: 'user_payment_methods',
    joinColumn: {
      name: 'user_id',
      foreignKeyConstraintName: 'user_payment_methods_user_id_fkey',
    },
    inverseJoinColumn: {
      name: 'payment_method_id',
      foreignKeyConstraintName: 'user_payment_methods_method_id_fkey',
    },
  })
  paymentMethods: PaymentMethod[];
}
