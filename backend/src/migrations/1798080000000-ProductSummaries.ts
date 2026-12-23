import { MigrationInterface, QueryRunner } from 'typeorm';
import { refreshSummaries } from '../importers/shared/summaries';

// Un resumen de precios por producto, para que buscar sea instantáneo
export class ProductSummaries1798080000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE product_summaries (
        product_id bigint NOT NULL,
        places integer NOT NULL,
        cents bigint NOT NULL,
        usual_cents bigint NOT NULL,
        CONSTRAINT product_summaries_pkey PRIMARY KEY (product_id),
        CONSTRAINT product_summaries_product_id_fkey
          FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
      )`);
    // Como las demás: nadie entra directo desde internet
    await queryRunner.query(
      'ALTER TABLE product_summaries ENABLE ROW LEVEL SECURITY',
    );
    await refreshSummaries(queryRunner);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('product_summaries');
  }
}
