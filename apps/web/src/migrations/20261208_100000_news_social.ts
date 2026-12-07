import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * News categories, the feed ingest's notes on a draft, member comments, likes, and the ingest's record of every story
 * address it has filed. The news and comment columns are Payload's own, generated and trimmed to these collections; a
 * comment goes with its news item and its member. `news_likes` and `news_feed_items` are plain tables that only
 * server code writes. `news_feed_items` outlives a deleted draft on purpose, so a story staff threw away is not filed
 * again on the next run.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_news_category" AS ENUM('running', 'cycling', 'gear', 'official');
    CREATE TYPE "public"."enum__news_v_version_category" AS ENUM('running', 'cycling', 'gear', 'official');
    CREATE TYPE "public"."enum_news_comments_moderation_state" AS ENUM('submitted', 'approved', 'rejected');

    ALTER TABLE "news" ADD COLUMN "category" "enum_news_category";
    ALTER TABLE "news" ADD COLUMN "ingest_feed" varchar;
    ALTER TABLE "news" ADD COLUMN "ingest_original_title" varchar;
    ALTER TABLE "news" ADD COLUMN "ingest_fetched_at" timestamp(3) with time zone;
    ALTER TABLE "_news_v" ADD COLUMN "version_category" "enum__news_v_version_category";
    ALTER TABLE "_news_v" ADD COLUMN "version_ingest_feed" varchar;
    ALTER TABLE "_news_v" ADD COLUMN "version_ingest_original_title" varchar;
    ALTER TABLE "_news_v" ADD COLUMN "version_ingest_fetched_at" timestamp(3) with time zone;
    CREATE INDEX "news_category_idx" ON "news" USING btree ("category");
    CREATE INDEX "_news_v_version_version_category_idx" ON "_news_v" USING btree ("version_category");

    CREATE TABLE "news_comments" (
      "id" serial PRIMARY KEY NOT NULL,
      "news_id" integer NOT NULL,
      "member_id" integer NOT NULL,
      "text" varchar NOT NULL,
      "moderation_state" "enum_news_comments_moderation_state" DEFAULT 'submitted' NOT NULL,
      "moderation_submitter_name" varchar,
      "moderation_submitter_email" varchar,
      "moderation_submitted_at" timestamp(3) with time zone,
      "moderation_decided_by_id" integer,
      "moderation_decided_at" timestamp(3) with time zone,
      "moderation_reason" varchar,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
    ALTER TABLE "news_comments" ADD CONSTRAINT "news_comments_news_id_news_id_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "news_comments" ADD CONSTRAINT "news_comments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."members"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "news_comments" ADD CONSTRAINT "news_comments_moderation_decided_by_id_staff_id_fk" FOREIGN KEY ("moderation_decided_by_id") REFERENCES "public"."staff"("id") ON DELETE set null ON UPDATE no action;
    CREATE INDEX "news_comments_news_idx" ON "news_comments" USING btree ("news_id");
    CREATE INDEX "news_comments_member_idx" ON "news_comments" USING btree ("member_id");
    CREATE INDEX "news_comments_moderation_moderation_decided_by_idx" ON "news_comments" USING btree ("moderation_decided_by_id");
    CREATE INDEX "news_comments_updated_at_idx" ON "news_comments" USING btree ("updated_at");
    CREATE INDEX "news_comments_created_at_idx" ON "news_comments" USING btree ("created_at");

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "news_comments_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_news_comments_fk" FOREIGN KEY ("news_comments_id") REFERENCES "public"."news_comments"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "payload_locked_documents_rels_news_comments_id_idx" ON "payload_locked_documents_rels" USING btree ("news_comments_id");

    CREATE TABLE "news_likes" (
      "news_id" integer NOT NULL REFERENCES "public"."news"("id") ON DELETE cascade,
      "member_id" integer NOT NULL REFERENCES "public"."members"("id") ON DELETE cascade,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      PRIMARY KEY ("news_id", "member_id")
    );
    CREATE INDEX "news_likes_member_idx" ON "news_likes" USING btree ("member_id");

    CREATE TABLE "news_feed_items" (
      "url" varchar PRIMARY KEY NOT NULL,
      "feed" varchar NOT NULL,
      "news_id" integer REFERENCES "public"."news"("id") ON DELETE set null,
      "seen_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "news_feed_items";
    DROP TABLE IF EXISTS "news_likes";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_news_comments_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_news_comments_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "news_comments_id";
    DROP TABLE IF EXISTS "news_comments" CASCADE;
    DROP INDEX IF EXISTS "_news_v_version_version_category_idx";
    DROP INDEX IF EXISTS "news_category_idx";
    ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_category";
    ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_ingest_feed";
    ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_ingest_original_title";
    ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_ingest_fetched_at";
    ALTER TABLE "news" DROP COLUMN IF EXISTS "category";
    ALTER TABLE "news" DROP COLUMN IF EXISTS "ingest_feed";
    ALTER TABLE "news" DROP COLUMN IF EXISTS "ingest_original_title";
    ALTER TABLE "news" DROP COLUMN IF EXISTS "ingest_fetched_at";
    DROP TYPE IF EXISTS "public"."enum_news_comments_moderation_state";
    DROP TYPE IF EXISTS "public"."enum__news_v_version_category";
    DROP TYPE IF EXISTS "public"."enum_news_category";
  `)
}
