import { MigrationInterface, QueryRunner } from 'typeorm';

// Los clubes de los supermercados (Mi Carrefour, MasClub...) también dan
// descuentos: se guardan como un medio de pago más, de tipo "club"
export class Clubs1798100000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await setKinds(queryRunner, ['credit', 'debit', 'wallet', 'cash', 'club']);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM promotions p USING promotion_payment_methods pm,
         payment_methods m
       WHERE pm.promotion_id = p.id AND m.id = pm.payment_method_id
         AND m.kind = 'club'`,
    );
    await queryRunner.query(`DELETE FROM payment_methods WHERE kind = 'club'`);
    await setKinds(queryRunner, ['credit', 'debit', 'wallet', 'cash']);
  }
}

async function setKinds(
  queryRunner: QueryRunner,
  kinds: string[],
): Promise<void> {
  const list = kinds.map((kind) => `'${kind}'`).join(',');
  await queryRunner.query(
    `ALTER TABLE payment_methods
       DROP CONSTRAINT payment_methods_kind_check,
       ADD CONSTRAINT payment_methods_kind_check CHECK (kind IN (${list}))`,
  );
}
