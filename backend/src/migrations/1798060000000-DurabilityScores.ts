// src/migrations/1798060000000-DurabilityScores.ts
import { MigrationInterface, QueryRunner } from 'typeorm';

// Puntajes oficiales de durabilidad por modelo, de 0 a 10
export class DurabilityScores1798060000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE durability_scores (
        id integer GENERATED ALWAYS AS IDENTITY,
        source_id smallint NOT NULL,
        category_id integer NOT NULL,
        brand_id integer NOT NULL,
        model text NOT NULL,
        score numeric(3,1) NOT NULL,
        reliability numeric(3,1) NOT NULL,
        repairability numeric(3,1) NOT NULL,
        CONSTRAINT durability_scores_pkey PRIMARY KEY (id),
        CONSTRAINT durability_scores_source_id_fkey
          FOREIGN KEY (source_id) REFERENCES sources (id),
        CONSTRAINT durability_scores_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES categories (id),
        CONSTRAINT durability_scores_brand_id_fkey
          FOREIGN KEY (brand_id) REFERENCES brands (id),
        CONSTRAINT durability_scores_key
          UNIQUE (category_id, brand_id, model, source_id),
        CONSTRAINT durability_scores_range_check CHECK
          (score BETWEEN 0 AND 10 AND reliability BETWEEN 0 AND 10
            AND repairability BETWEEN 0 AND 10)
      )`);
    // Como las demás: nadie entra directo desde internet
    await queryRunner.query(
      'ALTER TABLE durability_scores ENABLE ROW LEVEL SECURITY',
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('durability_scores');
  }
}
