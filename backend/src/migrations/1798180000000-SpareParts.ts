import { MigrationInterface, QueryRunner } from 'typeorm';

// Tubos, depósitos y cepillos de repuesto que estaban entre los aparatos: como
// salen poco, ganaban las comparaciones. La próxima carga los clasifica bien.
const PARTS =
  '^(tubo|carcasa|dep[oó]sito|cepillo (barre|de aspiraci[oó]n|rinconero|rodillo)|disco de)';

export class SpareParts1798180000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE products p SET category_id = NULL, category_is_estimated = false
       FROM categories c WHERE c.id = p.category_id AND p.name ~* $1
         AND c.name IN ('Aspiradora', 'Televisor', 'Herramienta eléctrica')`,
      [PARTS],
    );
  }

  // No hay nada que deshacer: la carga de cada día clasifica los productos
  public async down(): Promise<void> {}
}
