// src/entities/payment-method.entity.ts
import { Check, Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type PaymentKind = 'credit' | 'debit' | 'wallet' | 'cash' | 'club';

// Banco, billetera o club, red y tipo. Nunca números de tarjeta.
@Entity('payment_methods')
// Único (emisor, red, tipo), contando el vacío como un valor más
@Index('payment_methods_key', { synchronize: false })
@Check(
  'payment_methods_kind_check',
  `kind IN ('credit','debit','wallet','cash','club')`,
)
export class PaymentMethod {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'payment_methods_pkey',
  })
  id: number;

  @Column({ type: 'text' })
  issuer: string;

  @Column({ type: 'text', nullable: true })
  network: string | null;

  @Column({ type: 'text' })
  kind: PaymentKind;
}
