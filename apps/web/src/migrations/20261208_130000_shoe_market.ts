import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Indian MRP, release date, India availability, buy links and the lab review link on shoes. Every new column is nullable. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_shoes_available_in_india" AS ENUM('sold', 'not-sold');
    CREATE TABLE "shoes_buy_links" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "retailer" varchar NOT NULL,
      "url" varchar NOT NULL,
      "affiliate" boolean DEFAULT false
    );
    ALTER TABLE "shoes" ADD COLUMN "mrp_inr" numeric;
    ALTER TABLE "shoes" ADD COLUMN "price_checked_on" varchar;
    ALTER TABLE "shoes" ADD COLUMN "released_on" varchar;
    ALTER TABLE "shoes" ADD COLUMN "available_in_india" "enum_shoes_available_in_india";
    ALTER TABLE "shoes" ADD COLUMN "lab_review_url" varchar;
    ALTER TABLE "shoes_buy_links" ADD CONSTRAINT "shoes_buy_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shoes"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "shoes_buy_links_order_idx" ON "shoes_buy_links" USING btree ("_order");
    CREATE INDEX "shoes_buy_links_parent_id_idx" ON "shoes_buy_links" USING btree ("_parent_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE "shoes_buy_links" CASCADE;
    ALTER TABLE "shoes" DROP COLUMN "mrp_inr";
    ALTER TABLE "shoes" DROP COLUMN "price_checked_on";
    ALTER TABLE "shoes" DROP COLUMN "released_on";
    ALTER TABLE "shoes" DROP COLUMN "available_in_india";
    ALTER TABLE "shoes" DROP COLUMN "lab_review_url";
    DROP TYPE "public"."enum_shoes_available_in_india";
  `)
}
