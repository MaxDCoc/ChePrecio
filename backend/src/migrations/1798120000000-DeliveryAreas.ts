import { MigrationInterface, QueryRunner } from 'typeorm';

// Hasta dónde entrega una tienda online regional. Sin esto, a alguien de
// Buenos Aires se le recomendaba un supermercado de Córdoba.
export class DeliveryAreas1798120000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE stores
        ADD COLUMN delivery_km real,
        ADD CONSTRAINT stores_delivery_check CHECK (delivery_km IS NULL
          OR (is_online AND delivery_km > 0
            AND lat IS NOT NULL AND lng IS NOT NULL))`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE stores DROP COLUMN delivery_km');
  }
}
