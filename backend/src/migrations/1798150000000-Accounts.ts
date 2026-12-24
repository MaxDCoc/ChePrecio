import { MigrationInterface, QueryRunner } from 'typeorm';

// Las cuentas: lo que cada uno eligió, y en qué fechas solo se sabe el año.
// El mail deja de copiarse acá: ya lo guarda Supabase con la contraseña, y
// menos copias de un dato personal es mejor.
export class Accounts1798150000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users DROP COLUMN email');
    await queryRunner.query(`
      CREATE TABLE user_settings (
        user_id uuid NOT NULL,
        data jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT user_settings_pkey PRIMARY KEY (user_id),
        CONSTRAINT user_settings_user_id_fkey
          FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )`);
    await queryRunner.query(
      'ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY',
    );
    await queryRunner.query(`
      ALTER TABLE owned_items
        ADD COLUMN only_years boolean NOT NULL DEFAULT false`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE owned_items DROP COLUMN only_years');
    await queryRunner.query('DROP TABLE user_settings');
    await queryRunner.query(`
      ALTER TABLE users ADD COLUMN email text NOT NULL DEFAULT ''`);
    await queryRunner.query(`UPDATE users SET email = id::text`);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN email DROP DEFAULT,
        ADD CONSTRAINT users_email_key UNIQUE (email)`);
  }
}
