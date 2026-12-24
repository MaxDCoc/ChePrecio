import { MigrationInterface, QueryRunner } from 'typeorm';

const KEY = '(product_id, group_id, source_id)';

// Los precios de un producto están repartidos por toda la tabla. Con el precio
// adentro del índice salen todos juntos, y no hay que ir a buscar cada uno.
// pg_prewarm deja en memoria lo que usa la búsqueda (ver shared/speed.ts).
export class FasterPrices1798160000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS pg_prewarm');
    await queryRunner.query('DROP INDEX prices_current');
    await queryRunner.query(`
      CREATE UNIQUE INDEX prices_current ON prices ${KEY}
        INCLUDE (list_cents, promo1_cents, promo1_text, promo2_cents,
          promo2_text)
        WHERE valid_to IS NULL`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX prices_current');
    await queryRunner.query(`
      CREATE UNIQUE INDEX prices_current ON prices ${KEY}
        WHERE valid_to IS NULL`);
    await queryRunner.query('DROP EXTENSION pg_prewarm');
  }
}
