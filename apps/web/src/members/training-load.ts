import { sql } from '@payloadcms/db-postgres/drizzle'
import type { AthleteTrainingLoadView, TrainingLoad, TrainingLoadView, TrainingWeek } from '@erc/contract'
import {
  addDays,
  CLUB_TIME_ZONE,
  heartRateProfile,
  ok,
  scoreRun,
  todayIn,
  trainingLoad,
  weekOf,
  type Bpm,
  type CoachId,
  type HeartRateSettings,
  type LoadRun,
  type LocalDate,
  type MemberId,
  type Result,
  type Seconds,
  type Slug,
} from '@erc/domain'
import type { Payload } from 'payload'

import { coachedAthlete, stravaSharedWithCoach } from './coaching'
import type { Executor } from './run-metrics'
import type { OpFailure } from './run'

/** Days of runs read: enough for CTL's 42-day average to settle from a cold start. */
const WINDOW_DAYS = 180
const WEEKS_SHOWN = 8

type SettingsRow = { resting_bpm: number | null; max_bpm: number | null; threshold_bpm: number | null }

export async function readHeartRateSettings(db: Executor, member: MemberId): Promise<HeartRateSettings> {
  const { rows } = await db.execute(sql`SELECT resting_bpm, max_bpm, threshold_bpm FROM heart_rate_settings WHERE member_id = ${member}`)
  const row = rows[0] as SettingsRow | undefined
  return { resting: (row?.resting_bpm ?? null) as Bpm | null, max: (row?.max_bpm ?? null) as Bpm | null, threshold: (row?.threshold_bpm ?? null) as Bpm | null }
}

/** Clearing every number deletes the row, so nothing is kept that the member has taken back. */
export async function saveHeartRateSettings(db: Executor, member: MemberId, settings: HeartRateSettings): Promise<HeartRateSettings> {
  if (settings.resting === null && settings.max === null && settings.threshold === null) {
    await db.execute(sql`DELETE FROM heart_rate_settings WHERE member_id = ${member}`)
    return settings
  }
  await db.execute(sql`
    INSERT INTO heart_rate_settings (member_id, resting_bpm, max_bpm, threshold_bpm, updated_at)
    VALUES (${member}, ${settings.resting}, ${settings.max}, ${settings.threshold}, now())
    ON CONFLICT (member_id) DO UPDATE SET
      resting_bpm = EXCLUDED.resting_bpm, max_bpm = EXCLUDED.max_bpm, threshold_bpm = EXCLUDED.threshold_bpm, updated_at = now()`)
  return settings
}

/** The highest maximum any run recorded in the last 12 months, as the run page's zones use. */
async function recordedMaxHr(db: Executor, member: MemberId): Promise<Bpm | null> {
  const { rows } = await db.execute(sql`SELECT max(max_hr)::int AS max_hr FROM activity_metrics WHERE member_id = ${member} AND start_at > now() - interval '12 months'`)
  return ((rows[0] as { max_hr: number | null } | undefined)?.max_hr ?? null) as Bpm | null
}

type LoadRow = { on_date: string; moving_s: number; avg_hr: number | null; time_s: number[] | null; heartrate_bpm: number[] | null }

/** Every run since `from` with what the maths needs. Streams come only where they carry heart rate. */
async function loadRuns(db: Executor, member: MemberId, from: LocalDate): Promise<LoadRun[]> {
  const { rows } = await db.execute(sql`
    SELECT a.on_date::text AS on_date, a.moving_s, m.avg_hr, s.time_s, s.heartrate_bpm
    FROM activities a
    LEFT JOIN activity_metrics m ON m.member_id = a.member_id AND m.source = a.source AND m.ref = a.ref
    LEFT JOIN activity_streams s ON s.member_id = a.member_id AND s.source = a.source AND s.ref = a.ref AND s.heartrate_bpm IS NOT NULL
    WHERE a.member_id = ${member} AND a.on_date >= ${from}
    ORDER BY a.on_date`)
  return (rows as LoadRow[]).map((row) => ({
    on: row.on_date as LocalDate,
    moving: row.moving_s as Seconds,
    averageHr: row.avg_hr as Bpm | null,
    stream: row.time_s && row.heartrate_bpm ? { time: row.time_s, heartRate: row.heartrate_bpm } : null,
  }))
}

async function computeLoad(db: Executor, member: MemberId, settings: HeartRateSettings, recordedMax: Bpm | null): Promise<TrainingLoad> {
  const profile = heartRateProfile(settings, recordedMax)
  if (!profile.ok) return { kind: 'needs', missing: profile.error === 'no_resting' ? 'resting' : 'max' }
  const today = todayIn(CLUB_TIME_ZONE)
  const from = addDays(today, -(WINDOW_DAYS - 1))
  const scored = (await loadRuns(db, member, from)).map((run) => scoreRun(run, profile.value))
  const days = trainingLoad(scored, from, today)
  const firstWeek = addDays(weekOf(today).first, -7 * (WEEKS_SHOWN - 1))
  const weeks: TrainingWeek[] = Array.from({ length: WEEKS_SHOWN }, (_, i) => {
    const first = addDays(firstWeek, 7 * i)
    const last = addDays(first, 6)
    const inWeek = scored.filter((run) => run.tss !== null && run.on >= first && run.on <= last)
    return { first, tss: Math.round(inWeek.reduce((sum, run) => sum + (run.tss ?? 0), 0)), runs: inWeek.length }
  })
  const counted = scored.filter((run) => run.tss !== null)
  return {
    kind: 'ready',
    profile: profile.value,
    today: days[days.length - 1]!,
    weeks,
    scored: counted.length,
    unscored: scored.length - counted.length,
    firstRun: counted[0]?.on ?? null,
  }
}

export async function readTrainingLoad(db: Executor, member: MemberId): Promise<TrainingLoadView> {
  const [settings, recordedMax] = await Promise.all([readHeartRateSettings(db, member), recordedMaxHr(db, member)])
  return { settings, recordedMax, load: await computeLoad(db, member, settings, recordedMax) }
}

/**
 * A coach's read of an athlete's training load. It is built from Strava runs, so it follows the same rule as their
 * Strava runs: shown only while the club's switch is on and the athlete shares Strava with their coach.
 */
export async function readAthleteTrainingLoad(payload: Payload, coachId: CoachId, athleteSlug: Slug): Promise<Result<AthleteTrainingLoadView, OpFailure>> {
  const coached = await coachedAthlete(payload, coachId, athleteSlug)
  if (!coached.ok) return coached
  const db = payload.db.drizzle
  const member = coached.value.athlete.member_id as MemberId
  if (!(await stravaSharedWithCoach(db, member))) return ok({ shared: false })
  const [settings, recordedMax] = await Promise.all([readHeartRateSettings(db, member), recordedMaxHr(db, member)])
  return ok({ shared: true, load: await computeLoad(db, member, settings, recordedMax) })
}
