import { MigrationInterface, QueryRunner } from 'typeorm';

// Las fallas del servidor y de la app, para enterarse antes que la gente.
// El monitor avisa de las nuevas (src/monitor).
export class AppErrors1798170000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE app_errors (
        id text NOT NULL,
        source text NOT NULL,
        place text NOT NULL,
        message text NOT NULL,
        stack text,
        times integer NOT NULL DEFAULT 1,
        first_at timestamptz NOT NULL DEFAULT now(),
        last_at timestamptz NOT NULL DEFAULT now(),
        reported_at timestamptz,
        CONSTRAINT app_errors_pkey PRIMARY KEY (id),
        CONSTRAINT app_errors_source_check CHECK (source IN ('server','app'))
      )`);
    await queryRunner.query('ALTER TABLE app_errors ENABLE ROW LEVEL SECURITY');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE app_errors');
  }
}
