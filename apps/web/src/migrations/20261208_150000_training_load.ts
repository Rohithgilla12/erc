import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * The athlete's consent to show their Strava data to their coach, kept on the connection so disconnecting drops it,
 * and the heart-rate numbers the training-load maths needs. Both are app tables read by src/members, not collections.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE strava_connections ADD COLUMN IF NOT EXISTS share_with_coach boolean NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS heart_rate_settings (
      member_id integer PRIMARY KEY REFERENCES members (id) ON DELETE CASCADE,
      resting_bpm smallint CHECK (resting_bpm BETWEEN 30 AND 110),
      max_bpm smallint CHECK (max_bpm BETWEEN 120 AND 230),
      threshold_bpm smallint CHECK (threshold_bpm BETWEEN 30 AND 230),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE IF EXISTS heart_rate_settings;
    ALTER TABLE strava_connections DROP COLUMN IF EXISTS share_with_coach;
  `)
}
