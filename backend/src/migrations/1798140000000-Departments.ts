import { MigrationInterface, QueryRunner } from 'typeorm';

// El rubro de cada categoría, para filtrar y para que cada uno elija qué quiere
// ver. Lo completan las tiendas online al importarse. Y un índice para saber
// rápido qué precios valen en unas sucursales.
export class Departments1798140000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE categories ADD COLUMN department text',
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS store_groups_stores
       ON store_groups USING gin (store_ids)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX store_groups_stores');
    await queryRunner.query('ALTER TABLE categories DROP COLUMN department');
  }
}
