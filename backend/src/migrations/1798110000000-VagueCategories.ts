import { MigrationInterface, QueryRunner } from 'typeorm';

// Categorías que mezclan cosas distintas porque el nombre solo no dice nada:
// en "En aerosol" estaban el desodorante y el aromatizante de ambientes. Se
// vacían, y la próxima carga le pone a cada producto la que le corresponde.
const VAGUE = `^((en )?aerosol(es)?|en barra.*|roll.?on|regular|general|combos?|estuches?|cofres?|rostro|cuerpo|ojos|labios|facial(es)?|corporal(es)?|limpieza|hidrataci[oó]n|tratamientos?|accesorios)$`;

export class VagueCategories1798110000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE products p SET category_id = NULL, category_is_estimated = false
       FROM categories c WHERE c.id = p.category_id AND c.name ~* $1`,
      [VAGUE],
    );
    await queryRunner.query('DELETE FROM categories WHERE name ~* $1', [VAGUE]);
  }

  // No hay nada que deshacer: la carga de cada día clasifica los productos
  public async down(): Promise<void> {}
}
