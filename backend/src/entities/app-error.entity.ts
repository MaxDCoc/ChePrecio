import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

export type ErrorSource = 'server' | 'app';

// Lo que falló en el servidor o en la app de alguien. La misma falla es una
// sola fila, con cuántas veces pasó. No dice a quién le pasó.
@Entity('app_errors')
@Check('app_errors_source_check', `source IN ('server','app')`)
export class AppError {
  // Un resumen de qué falló y dónde
  @PrimaryColumn({ type: 'text', primaryKeyConstraintName: 'app_errors_pkey' })
  id: string;

  @Column({ type: 'text' })
  source: ErrorSource;

  // La ruta o la pantalla
  @Column({ type: 'text' })
  place: string;

  @Column({ type: 'text' })
  message: string;

  // Por dónde pasó el programa antes de fallar
  @Column({ type: 'text', nullable: true })
  stack: string | null;

  @Column({ type: 'integer', default: 1 })
  times: number;

  @Column({ name: 'first_at', type: 'timestamptz', default: () => 'now()' })
  firstAt: Date;

  @Column({ name: 'last_at', type: 'timestamptz', default: () => 'now()' })
  lastAt: Date;

  // Cuándo se avisó por mail
  @Column({ name: 'reported_at', type: 'timestamptz', nullable: true })
  reportedAt: Date | null;
}
