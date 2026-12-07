import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Spec fields on shoes. Every column is nullable, so the shoes already listed stay valid until someone fills them in. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_shoes_support" AS ENUM('neutral', 'stability');
    CREATE TYPE "public"."enum_shoes_plate" AS ENUM('none', 'nylon-plastic', 'carbon');
    ALTER TABLE "shoes" ADD COLUMN "current_version" varchar;
    ALTER TABLE "shoes" ADD COLUMN "support" "enum_shoes_support";
    ALTER TABLE "shoes" ADD COLUMN "plate" "enum_shoes_plate";
    ALTER TABLE "shoes" ADD COLUMN "weight_grams" numeric;
    ALTER TABLE "shoes" ADD COLUMN "drop_mm" numeric;
    ALTER TABLE "shoes" ADD COLUMN "heel_stack_mm" numeric;
    ALTER TABLE "shoes" ADD COLUMN "forefoot_stack_mm" numeric;
    ALTER TABLE "shoes" ADD COLUMN "best_for" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "shoes" DROP COLUMN "current_version";
    ALTER TABLE "shoes" DROP COLUMN "support";
    ALTER TABLE "shoes" DROP COLUMN "plate";
    ALTER TABLE "shoes" DROP COLUMN "weight_grams";
    ALTER TABLE "shoes" DROP COLUMN "drop_mm";
    ALTER TABLE "shoes" DROP COLUMN "heel_stack_mm";
    ALTER TABLE "shoes" DROP COLUMN "forefoot_stack_mm";
    ALTER TABLE "shoes" DROP COLUMN "best_for";
    DROP TYPE "public"."enum_shoes_support";
    DROP TYPE "public"."enum_shoes_plate";
  `)
}
