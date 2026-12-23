import { MigrationInterface, QueryRunner } from 'typeorm';

// Hay productos que ninguna tienda online clasificó: su categoría se deduce
// del nombre y queda marcada, para no confundirla con una segura
export class EstimatedCategories1798070000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE products
        ADD COLUMN category_is_estimated boolean NOT NULL DEFAULT false,
        ADD COLUMN sepa_name text,
        ADD CONSTRAINT products_category_is_estimated_check
          CHECK (category_id IS NOT NULL OR NOT category_is_estimated)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE products SET category_id = NULL, category_is_estimated = false
      WHERE category_is_estimated`);
    await queryRunner.query(`
      ALTER TABLE products
        DROP COLUMN category_is_estimated,
        DROP COLUMN sepa_name`);
  }
}
