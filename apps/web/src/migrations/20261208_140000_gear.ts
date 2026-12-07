import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** The gear collection: items, their versions, buy links, and related articles. Nothing existing changes. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_gear_category" AS ENUM('waist-belts', 'hydration-vests', 'bottles', 'energy-gels', 'electrolytes', 'tees', 'shorts', 'socks', 'caps-visors', 'headbands', 'sunscreen', 'anti-chafing', 'ankle-supports', 'shoe-care');
    CREATE TYPE "public"."enum_gear_price_band_inr" AS ENUM('under-500', '500-1500', '1500-3000', '3000-6000', 'over-6000');
    CREATE TYPE "public"."enum_gear_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum__gear_v_version_category" AS ENUM('waist-belts', 'hydration-vests', 'bottles', 'energy-gels', 'electrolytes', 'tees', 'shorts', 'socks', 'caps-visors', 'headbands', 'sunscreen', 'anti-chafing', 'ankle-supports', 'shoe-care');
    CREATE TYPE "public"."enum__gear_v_version_price_band_inr" AS ENUM('under-500', '500-1500', '1500-3000', '3000-6000', 'over-6000');
    CREATE TYPE "public"."enum__gear_v_version_status" AS ENUM('draft', 'published');

    CREATE TABLE "gear" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" varchar,
      "brand" varchar,
      "slug" varchar,
      "category" "enum_gear_category",
      "description" varchar,
      "why_it_helps" varchar,
      "caution" varchar,
      "image_id" integer,
      "price_band_inr" "enum_gear_price_band_inr",
      "workflow" jsonb DEFAULT '{"live":{"kind":"none"},"revision":{"kind":"draft"}}'::jsonb,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "_status" "enum_gear_status" DEFAULT 'draft'
    );

    CREATE TABLE "gear_buy_links" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "retailer" varchar,
      "url" varchar
    );

    CREATE TABLE "gear_rels" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "posts_id" integer
    );

    CREATE TABLE "_gear_v" (
      "id" serial PRIMARY KEY NOT NULL,
      "parent_id" integer,
      "version_name" varchar,
      "version_brand" varchar,
      "version_slug" varchar,
      "version_category" "enum__gear_v_version_category",
      "version_description" varchar,
      "version_why_it_helps" varchar,
      "version_caution" varchar,
      "version_image_id" integer,
      "version_price_band_inr" "enum__gear_v_version_price_band_inr",
      "version_workflow" jsonb DEFAULT '{"live":{"kind":"none"},"revision":{"kind":"draft"}}'::jsonb,
      "version_updated_at" timestamp(3) with time zone,
      "version_created_at" timestamp(3) with time zone,
      "version__status" "enum__gear_v_version_status" DEFAULT 'draft',
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "latest" boolean
    );

    CREATE TABLE "_gear_v_version_buy_links" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "retailer" varchar,
      "url" varchar,
      "_uuid" varchar
    );

    CREATE TABLE "_gear_v_rels" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer,
      "parent_id" integer NOT NULL,
      "path" varchar NOT NULL,
      "posts_id" integer
    );

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gear_id" integer;

    ALTER TABLE "gear" ADD CONSTRAINT "gear_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "gear_buy_links" ADD CONSTRAINT "gear_buy_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gear"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "gear_rels" ADD CONSTRAINT "gear_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."gear"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "gear_rels" ADD CONSTRAINT "gear_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_gear_v" ADD CONSTRAINT "_gear_v_parent_id_gear_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."gear"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_gear_v" ADD CONSTRAINT "_gear_v_version_image_id_media_id_fk" FOREIGN KEY ("version_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "_gear_v_version_buy_links" ADD CONSTRAINT "_gear_v_version_buy_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_gear_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_gear_v_rels" ADD CONSTRAINT "_gear_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_gear_v"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_gear_v_rels" ADD CONSTRAINT "_gear_v_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gear_fk" FOREIGN KEY ("gear_id") REFERENCES "public"."gear"("id") ON DELETE cascade ON UPDATE no action;

    CREATE UNIQUE INDEX "gear_slug_idx" ON "gear" USING btree ("slug");
    CREATE INDEX "gear_category_idx" ON "gear" USING btree ("category");
    CREATE INDEX "gear_image_idx" ON "gear" USING btree ("image_id");
    CREATE INDEX "gear_updated_at_idx" ON "gear" USING btree ("updated_at");
    CREATE INDEX "gear_created_at_idx" ON "gear" USING btree ("created_at");
    CREATE INDEX "gear__status_idx" ON "gear" USING btree ("_status");
    CREATE INDEX "gear_buy_links_order_idx" ON "gear_buy_links" USING btree ("_order");
    CREATE INDEX "gear_buy_links_parent_id_idx" ON "gear_buy_links" USING btree ("_parent_id");
    CREATE INDEX "gear_rels_order_idx" ON "gear_rels" USING btree ("order");
    CREATE INDEX "gear_rels_parent_idx" ON "gear_rels" USING btree ("parent_id");
    CREATE INDEX "gear_rels_path_idx" ON "gear_rels" USING btree ("path");
    CREATE INDEX "gear_rels_posts_id_idx" ON "gear_rels" USING btree ("posts_id");
    CREATE INDEX "_gear_v_parent_idx" ON "_gear_v" USING btree ("parent_id");
    CREATE INDEX "_gear_v_version_version_slug_idx" ON "_gear_v" USING btree ("version_slug");
    CREATE INDEX "_gear_v_version_version_category_idx" ON "_gear_v" USING btree ("version_category");
    CREATE INDEX "_gear_v_version_version_image_idx" ON "_gear_v" USING btree ("version_image_id");
    CREATE INDEX "_gear_v_version_version_updated_at_idx" ON "_gear_v" USING btree ("version_updated_at");
    CREATE INDEX "_gear_v_version_version_created_at_idx" ON "_gear_v" USING btree ("version_created_at");
    CREATE INDEX "_gear_v_version_version__status_idx" ON "_gear_v" USING btree ("version__status");
    CREATE INDEX "_gear_v_created_at_idx" ON "_gear_v" USING btree ("created_at");
    CREATE INDEX "_gear_v_updated_at_idx" ON "_gear_v" USING btree ("updated_at");
    CREATE INDEX "_gear_v_latest_idx" ON "_gear_v" USING btree ("latest");
    CREATE INDEX "_gear_v_version_buy_links_order_idx" ON "_gear_v_version_buy_links" USING btree ("_order");
    CREATE INDEX "_gear_v_version_buy_links_parent_id_idx" ON "_gear_v_version_buy_links" USING btree ("_parent_id");
    CREATE INDEX "_gear_v_rels_order_idx" ON "_gear_v_rels" USING btree ("order");
    CREATE INDEX "_gear_v_rels_parent_idx" ON "_gear_v_rels" USING btree ("parent_id");
    CREATE INDEX "_gear_v_rels_path_idx" ON "_gear_v_rels" USING btree ("path");
    CREATE INDEX "_gear_v_rels_posts_id_idx" ON "_gear_v_rels" USING btree ("posts_id");
    CREATE INDEX "payload_locked_documents_rels_gear_id_idx" ON "payload_locked_documents_rels" USING btree ("gear_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "payload_locked_documents_rels_gear_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gear_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "gear_id";
    DROP TABLE IF EXISTS "_gear_v_rels" CASCADE;
    DROP TABLE IF EXISTS "_gear_v_version_buy_links" CASCADE;
    DROP TABLE IF EXISTS "_gear_v" CASCADE;
    DROP TABLE IF EXISTS "gear_rels" CASCADE;
    DROP TABLE IF EXISTS "gear_buy_links" CASCADE;
    DROP TABLE IF EXISTS "gear" CASCADE;
    DROP TYPE IF EXISTS "public"."enum__gear_v_version_status";
    DROP TYPE IF EXISTS "public"."enum__gear_v_version_price_band_inr";
    DROP TYPE IF EXISTS "public"."enum__gear_v_version_category";
    DROP TYPE IF EXISTS "public"."enum_gear_status";
    DROP TYPE IF EXISTS "public"."enum_gear_price_band_inr";
    DROP TYPE IF EXISTS "public"."enum_gear_category";
  `)
}
