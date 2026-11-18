import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddedPendingToSubscriptionStatus1794610045614 implements MigrationInterface {
  transaction = false;
  name = 'AddedPendingToSubscriptionStatus1794610045614';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."subscription_status_enum" ADD VALUE 'pending'`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription" ALTER COLUMN "status" SET DEFAULT 'pending'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "subscription" ALTER COLUMN "status" SET DEFAULT 'active'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."subscription_status_enum_old" AS ENUM('active', ' cancelled', 'expired', 'past_due')`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscription" ALTER COLUMN "status" TYPE "public"."subscription_status_enum_old" USING "status"::"text"::"public"."subscription_status_enum_old"`,
    );
    await queryRunner.query(`DROP TYPE "public"."subscription_status_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."subscription_status_enum_old" RENAME TO "subscription_status_enum"`,
    );
  }
}
