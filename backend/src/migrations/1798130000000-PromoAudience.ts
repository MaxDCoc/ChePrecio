import { MigrationInterface, QueryRunner } from 'typeorm';

// Para quién es una promo, cuando no alcanza con tener la tarjeta: "si cobrás
// el sueldo ahí", "jubilados", "con tarjetas Black". Se completa al importar.
export class PromoAudience1798130000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE promotions ADD COLUMN audience text');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE promotions DROP COLUMN audience');
  }
}
