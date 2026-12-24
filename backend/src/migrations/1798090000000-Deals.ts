import { MigrationInterface, QueryRunner } from 'typeorm';
import { refreshDeals } from '../importers/shared/deals';

// Los productos rebajados, para que el inicio de la app abra al instante
export class Deals1798090000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE deals (
        product_id bigint NOT NULL,
        group_id integer NOT NULL,
        cents bigint NOT NULL,
        was_cents bigint NOT NULL,
        percent smallint NOT NULL,
        CONSTRAINT deals_pkey PRIMARY KEY (product_id, group_id),
        CONSTRAINT deals_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
        CONSTRAINT deals_group_id_fkey
          FOREIGN KEY (group_id) REFERENCES store_groups (id) ON DELETE CASCADE
      )`);
    await queryRunner.query(
      'CREATE INDEX deals_group_id_idx ON deals (group_id)',
    );
    // Como las demás: nadie entra directo desde internet
    await queryRunner.query('ALTER TABLE deals ENABLE ROW LEVEL SECURITY');
    await refreshDeals(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('deals');
  }
}
