import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdatedPlanTblWithMaxMembersAndMaxProjetcsProperty1795439236138 implements MigrationInterface {
  name = 'UpdatedPlanTblWithMaxMembersAndMaxProjetcsProperty1795439236138';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "plan" ADD "maxMembers" integer NOT NULL DEFAULT 5`,
    );
    await queryRunner.query(
      `ALTER TABLE "plan" ADD "maxProjects" integer NOT NULL DEFAULT 10`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "plan" DROP COLUMN "maxProjects"`);
    await queryRunner.query(`ALTER TABLE "plan" DROP COLUMN "maxMembers"`);
  }
}
