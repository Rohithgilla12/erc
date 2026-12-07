import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * `content_consents` logs each acceptance of the disclaimer. It is plain SQL, like `intakes`, so it never appears in
 * the admin or the REST API, and it holds no IP address or browser details. Erasing a member keeps the row without the
 * link to them. Training plans also gain a `references` array, laid out as Payload lays out `posts_references`.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "content_consents" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "disclaimer_version" varchar NOT NULL,
      "member_id" integer REFERENCES "public"."members"("id") ON DELETE set null,
      "anonymous_id" uuid NOT NULL,
      "content_kind" varchar NOT NULL CHECK ("content_kind" IN ('article', 'plan')),
      "content_slug" varchar NOT NULL
    );
    CREATE INDEX IF NOT EXISTS "content_consents_member_id_idx" ON "content_consents" USING btree ("member_id");
    CREATE INDEX IF NOT EXISTS "content_consents_anonymous_id_idx" ON "content_consents" USING btree ("anonymous_id");

    CREATE TABLE IF NOT EXISTS "training_plans_references" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "title" varchar,
      "url" varchar,
      "publisher" varchar
    );
    CREATE TABLE IF NOT EXISTS "_training_plans_v_version_references" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" serial PRIMARY KEY NOT NULL,
      "title" varchar,
      "url" varchar,
      "publisher" varchar,
      "_uuid" varchar
    );
    ALTER TABLE "training_plans_references" ADD CONSTRAINT "training_plans_references_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."training_plans"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "_training_plans_v_version_references" ADD CONSTRAINT "_training_plans_v_version_references_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_training_plans_v"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX IF NOT EXISTS "training_plans_references_order_idx" ON "training_plans_references" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "training_plans_references_parent_id_idx" ON "training_plans_references" USING btree ("_parent_id");
    CREATE INDEX IF NOT EXISTS "_training_plans_v_version_references_order_idx" ON "_training_plans_v_version_references" USING btree ("_order");
    CREATE INDEX IF NOT EXISTS "_training_plans_v_version_references_parent_id_idx" ON "_training_plans_v_version_references" USING btree ("_parent_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS "_training_plans_v_version_references" CASCADE;
    DROP TABLE IF EXISTS "training_plans_references" CASCADE;
    DROP TABLE IF EXISTS "content_consents";
  `)
}
