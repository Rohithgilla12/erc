import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// The DDL Payload generates for the `readings` collection: an editorial collection with drafts, a has-many relation to
// topics, and a unique link so the same article is listed once.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_readings_source_kind" AS ENUM('platform', 'nutrition', 'coach', 'publication');
    CREATE TYPE "public"."enum_readings_status" AS ENUM('draft', 'published');
    CREATE TYPE "public"."enum__readings_v_version_source_kind" AS ENUM('platform', 'nutrition', 'coach', 'publication');
    CREATE TYPE "public"."enum__readings_v_version_status" AS ENUM('draft', 'published');

    CREATE TABLE IF NOT EXISTS "readings" (
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar,
      "summary" varchar,
      "url" varchar,
      "source_name" varchar,
      "source_kind" "enum_readings_source_kind",
      "published_on" varchar,
      "medical" boolean DEFAULT false,
      "workflow" jsonb DEFAULT '{"live":{"kind":"none"},"revision":{"kind":"draft"}}'::jsonb,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "_status" "enum_readings_status" DEFAULT 'draft'
    );

    CREATE TABLE IF NOT EXISTS "readings_rels" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer,
      "parent_id" integer NOT NULL REFERENCES "public"."readings"("id") ON DELETE cascade,
      "path" varchar NOT NULL,
      "topics_id" integer REFERENCES "public"."topics"("id") ON DELETE cascade
    );

    CREATE TABLE IF NOT EXISTS "_readings_v" (
      "id" serial PRIMARY KEY NOT NULL,
      "parent_id" integer REFERENCES "public"."readings"("id") ON DELETE set null,
      "version_title" varchar,
      "version_summary" varchar,
      "version_url" varchar,
      "version_source_name" varchar,
      "version_source_kind" "enum__readings_v_version_source_kind",
      "version_published_on" varchar,
      "version_medical" boolean DEFAULT false,
      "version_workflow" jsonb DEFAULT '{"live":{"kind":"none"},"revision":{"kind":"draft"}}'::jsonb,
      "version_updated_at" timestamp(3) with time zone,
      "version_created_at" timestamp(3) with time zone,
      "version__status" "enum__readings_v_version_status" DEFAULT 'draft',
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "latest" boolean
    );

    CREATE TABLE IF NOT EXISTS "_readings_v_rels" (
      "id" serial PRIMARY KEY NOT NULL,
      "order" integer,
      "parent_id" integer NOT NULL REFERENCES "public"."_readings_v"("id") ON DELETE cascade,
      "path" varchar NOT NULL,
      "topics_id" integer REFERENCES "public"."topics"("id") ON DELETE cascade
    );

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "readings_id" integer REFERENCES "public"."readings"("id") ON DELETE cascade;

    CREATE UNIQUE INDEX IF NOT EXISTS "readings_url_idx" ON "readings" USING btree ("url");
    CREATE INDEX IF NOT EXISTS "readings_updated_at_idx" ON "readings" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "readings_created_at_idx" ON "readings" USING btree ("created_at");
    CREATE INDEX IF NOT EXISTS "readings__status_idx" ON "readings" USING btree ("_status");
    CREATE INDEX IF NOT EXISTS "readings_rels_order_idx" ON "readings_rels" USING btree ("order");
    CREATE INDEX IF NOT EXISTS "readings_rels_parent_idx" ON "readings_rels" USING btree ("parent_id");
    CREATE INDEX IF NOT EXISTS "readings_rels_path_idx" ON "readings_rels" USING btree ("path");
    CREATE INDEX IF NOT EXISTS "readings_rels_topics_id_idx" ON "readings_rels" USING btree ("topics_id");
    CREATE INDEX IF NOT EXISTS "_readings_v_parent_idx" ON "_readings_v" USING btree ("parent_id");
    CREATE INDEX IF NOT EXISTS "_readings_v_version_version_url_idx" ON "_readings_v" USING btree ("version_url");
    CREATE INDEX IF NOT EXISTS "_readings_v_version_version_updated_at_idx" ON "_readings_v" USING btree ("version_updated_at");
    CREATE INDEX IF NOT EXISTS "_readings_v_version_version_created_at_idx" ON "_readings_v" USING btree ("version_created_at");
    CREATE INDEX IF NOT EXISTS "_readings_v_version_version__status_idx" ON "_readings_v" USING btree ("version__status");
    CREATE INDEX IF NOT EXISTS "_readings_v_created_at_idx" ON "_readings_v" USING btree ("created_at");
    CREATE INDEX IF NOT EXISTS "_readings_v_updated_at_idx" ON "_readings_v" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "_readings_v_latest_idx" ON "_readings_v" USING btree ("latest");
    CREATE INDEX IF NOT EXISTS "_readings_v_rels_order_idx" ON "_readings_v_rels" USING btree ("order");
    CREATE INDEX IF NOT EXISTS "_readings_v_rels_parent_idx" ON "_readings_v_rels" USING btree ("parent_id");
    CREATE INDEX IF NOT EXISTS "_readings_v_rels_path_idx" ON "_readings_v_rels" USING btree ("path");
    CREATE INDEX IF NOT EXISTS "_readings_v_rels_topics_id_idx" ON "_readings_v_rels" USING btree ("topics_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_readings_id_idx" ON "payload_locked_documents_rels" USING btree ("readings_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "payload_locked_documents_rels_readings_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "readings_id";
    DROP TABLE IF EXISTS "_readings_v_rels" CASCADE;
    DROP TABLE IF EXISTS "_readings_v" CASCADE;
    DROP TABLE IF EXISTS "readings_rels" CASCADE;
    DROP TABLE IF EXISTS "readings" CASCADE;
    DROP TYPE IF EXISTS "public"."enum__readings_v_version_status";
    DROP TYPE IF EXISTS "public"."enum__readings_v_version_source_kind";
    DROP TYPE IF EXISTS "public"."enum_readings_status";
    DROP TYPE IF EXISTS "public"."enum_readings_source_kind";
  `)
}
