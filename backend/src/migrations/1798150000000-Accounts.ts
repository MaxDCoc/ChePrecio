import { MigrationInterface, QueryRunner } from 'typeorm';

// Las cuentas: lo que cada uno eligió, y lo que tiene o tuvo en su casa. Lo que
// duró muchos años casi nunca sigue en venta: alcanza con saber qué era y, si
// se acuerda, la marca.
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
        ALTER COLUMN product_id DROP NOT NULL,
        ADD COLUMN category_id integer NOT NULL,
        ADD COLUMN brand_id integer,
        ADD CONSTRAINT owned_items_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES categories (id),
        ADD CONSTRAINT owned_items_brand_id_fkey
          FOREIGN KEY (brand_id) REFERENCES brands (id)`);
    await queryRunner.query(`
      CREATE INDEX owned_items_category
        ON owned_items (category_id, brand_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DELETE FROM owned_items WHERE product_id IS NULL');
    await queryRunner.query(`
      ALTER TABLE owned_items
        DROP COLUMN brand_id,
        DROP COLUMN category_id,
        ALTER COLUMN product_id SET NOT NULL`);
    await queryRunner.query('DROP TABLE user_settings');
    await queryRunner.query(`
      ALTER TABLE users ADD COLUMN email text NOT NULL DEFAULT ''`);
    await queryRunner.query(`UPDATE users SET email = id::text`);
    await queryRunner.query(`
      ALTER TABLE users ALTER COLUMN email DROP DEFAULT,
        ADD CONSTRAINT users_email_key UNIQUE (email)`);
  }
}
