// src/entities/import-run.entity.ts
import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Chain } from './chain.entity';
import { numberTransformer } from './number.transformer';
import { Source } from './source.entity';

export type ImportStatus = 'running' | 'ok' | 'failed';

// Qué se cargó, cuándo y si falló. La fecha de la última carga buena
// de una cadena es la fecha de sus precios vigentes.
@Entity('import_runs')
// Único (fuente, cadena, fecha) entre las cargas que terminaron bien
@Index('import_runs_once', { synchronize: false })
@Check('import_runs_status_check', `status IN ('running','ok','failed')`)
export class ImportRun {
  @PrimaryGeneratedColumn('identity', {
    type: 'bigint',
    generatedIdentity: 'ALWAYS',
    primaryKeyConstraintName: 'import_runs_pkey',
  })
  id: string;

  @ManyToOne(() => Source, { nullable: false })
  @JoinColumn({
    name: 'source_id',
    foreignKeyConstraintName: 'import_runs_source_id_fkey',
  })
  source: Source;

  @Column({ name: 'source_id', type: 'smallint' })
  sourceId: number;

  // SEPA llega en un archivo por cadena; en otras fuentes queda vacío
  @ManyToOne(() => Chain, { nullable: true })
  @JoinColumn({
    name: 'chain_id',
    foreignKeyConstraintName: 'import_runs_chain_id_fkey',
  })
  chain: Chain | null;

  @Column({ name: 'chain_id', type: 'integer', nullable: true })
  chainId: number | null;

  @Column({ name: 'data_date', type: 'date' })
  dataDate: string;

  @Column({ type: 'text', default: 'running' })
  status: ImportStatus;

  @Column({
    name: 'rows_read',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  rowsRead: number | null;

  @Column({
    name: 'rows_saved',
    type: 'bigint',
    nullable: true,
    transformer: numberTransformer,
  })
  rowsSaved: number | null;

  @Column({ type: 'text', nullable: true })
  error: string | null;

  @Column({ name: 'started_at', type: 'timestamptz', default: () => 'now()' })
  startedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date | null;
}
