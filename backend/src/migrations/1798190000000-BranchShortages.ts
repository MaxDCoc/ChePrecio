import { MigrationInterface, QueryRunner } from 'typeorm';

// En qué sucursales no se vende un producto, aunque la cadena informe su
// precio en el SEPA (src/importers/branches)
export class BranchShortages1798190000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE branch_shortages (
        product_id bigint NOT NULL,
        chain_id integer NOT NULL,
        store_ids integer[] NOT NULL,
        CONSTRAINT branch_shortages_pkey PRIMARY KEY (chain_id, product_id),
        CONSTRAINT branch_shortages_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
        CONSTRAINT branch_shortages_chain_id_fkey
          FOREIGN KEY (chain_id) REFERENCES chains (id)
      )`);
    await queryRunner.query(
      'CREATE INDEX branch_shortages_product_id_idx ON branch_shortages (product_id)',
    );
    await queryRunner.query(
      'ALTER TABLE branch_shortages ENABLE ROW LEVEL SECURITY',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE branch_shortages');
  }
}
