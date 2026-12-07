import { collect, firstOf, type FieldErrors, type FieldResult } from './form-fields'
import type { RawInput } from './members'
import { addDays, daysBetween, err, ok, type LocalDate, type Result, type Seconds } from './primitives'
import { MAX_SAMPLE_GAP_S, type Bpm } from './run-metrics'

/**
 * Heart-rate training load: hrTSS per run, then CTL, ATL and TSB over days.
 *
 * hrTSS is Banister's TRIMP scaled so that one hour at threshold heart rate scores 100, which is what TSS means.
 * For each sample interval of `dt` seconds at heart rate `hr`:
 *
 *   x      = (hr - resting) / (max - resting), clamped to 0..1     (fraction of heart rate reserve)
 *   TRIMP += dt / 3600 * x * e^(1.92 * x)                           (Banister 1991, his coefficient for men)
 *   hrTSS  = 100 * TRIMP / (xT * e^(1.92 * xT)),  xT = (threshold - resting) / (max - resting)
 *
 * ERC does not ask for sex, so the men's coefficient applies to everyone; scaling to the threshold hour cancels most
 * of the difference. A run with only an average heart rate uses that average over its moving time, which reads a
 * little low for uneven efforts. A run with no heart rate scores nothing and is counted as missing.
 */
export const TRIMP_COEFFICIENT = 1.92

/** Days over which fitness (CTL) and fatigue (ATL) average. */
export const CTL_DAYS = 42
export const ATL_DAYS = 7

/** Threshold, when the member gives none, at 85% of heart rate reserve above resting (Karvonen). A rule of thumb. */
export const THRESHOLD_RESERVE_FRACTION = 0.85

export const RESTING_HR_RANGE = [30, 110] as const
export const MAX_HR_RANGE = [120, 230] as const

/** What a member tells ERC. Any may be left empty: max is then estimated from runs, threshold from resting and max. */
export type HeartRateSettings = { resting: Bpm | null; max: Bpm | null; threshold: Bpm | null }

export type HeartRateProfile = {
  resting: Bpm
  max: Bpm
  threshold: Bpm
  maxFrom: 'entered' | 'recorded'
  thresholdFrom: 'entered' | 'estimated'
}

const BPM = /^\d{2,3}$/

const bpmField = (raw: unknown, [low, high]: readonly [number, number], what: string): FieldResult<Bpm | null> => {
  const text = typeof raw === 'number' ? String(raw) : firstOf(raw)
  if (text === '') return ok(null)
  const value = Number(text)
  return BPM.test(text) && value >= low && value <= high ? ok(value as Bpm) : err(`Enter your ${what} as beats a minute, from ${low} to ${high}.`)
}

/** `resting`, `max` and `threshold` in beats a minute, each optional, in the order resting < threshold < max. */
export const parseHeartRateSettings = (raw: RawInput): Result<HeartRateSettings, FieldErrors> => {
  const parsed = collect({
    resting: bpmField(raw.resting, RESTING_HR_RANGE, 'resting heart rate'),
    max: bpmField(raw.max, MAX_HR_RANGE, 'maximum heart rate'),
    threshold: bpmField(raw.threshold, [RESTING_HR_RANGE[0], MAX_HR_RANGE[1]], 'threshold heart rate'),
  })
  if (!parsed.ok) return parsed
  const { resting, max, threshold } = parsed.value
  if (resting !== null && max !== null && max - resting < 40) return err({ max: 'Your maximum should be at least 40 beats above your resting heart rate. Check both.' })
  if (threshold !== null && resting !== null && threshold <= resting) return err({ threshold: 'Your threshold should be above your resting heart rate.' })
  if (threshold !== null && max !== null && threshold >= max) return err({ threshold: 'Your threshold should be below your maximum heart rate.' })
  return ok({ resting, max, threshold })
}

/**
 * The numbers the maths uses. Resting must be entered: nothing a run records stands in for it. Max falls back to the
 * highest maximum the member's runs recorded, and threshold to the Karvonen estimate.
 */
export const heartRateProfile = (settings: HeartRateSettings, recordedMax: Bpm | null): Result<HeartRateProfile, 'no_resting' | 'no_max'> => {
  if (settings.resting === null) return err('no_resting')
  const max = settings.max ?? recordedMax
  if (max === null || max <= settings.resting) return err('no_max')
  const entered = settings.threshold !== null && settings.threshold > settings.resting && settings.threshold < max ? settings.threshold : null
  return ok({
    resting: settings.resting,
    max,
    threshold: entered ?? (Math.round(settings.resting + THRESHOLD_RESERVE_FRACTION * (max - settings.resting)) as Bpm),
    maxFrom: settings.max === null ? 'recorded' : 'entered',
    thresholdFrom: entered === null ? 'estimated' : 'entered',
  })
}

const reserveFraction = (bpm: number, profile: HeartRateProfile): number =>
  Math.min(1, Math.max(0, (bpm - profile.resting) / (profile.max - profile.resting)))

const trimpPerHour = (fraction: number): number => fraction * Math.exp(TRIMP_COEFFICIENT * fraction)

const thresholdHour = (profile: HeartRateProfile): number => trimpPerHour(reserveFraction(profile.threshold, profile))

/** hrTSS from a heart-rate stream, crediting each sample interval to the heart rate at its start and skipping pauses. */
export const hrTssFromStream = (time: readonly number[], heartRate: readonly number[], profile: HeartRateProfile): number => {
  let trimp = 0
  for (let i = 0; i + 1 < time.length; i++) {
    const gap = (time[i + 1] ?? 0) - (time[i] ?? 0)
    const bpm = heartRate[i]
    if (gap <= 0 || gap > MAX_SAMPLE_GAP_S || bpm === undefined || !(bpm > 0)) continue
    trimp += (gap / 3600) * trimpPerHour(reserveFraction(bpm, profile))
  }
  return (100 * trimp) / thresholdHour(profile)
}

/** hrTSS from a run's average heart rate held for its moving time. */
export const hrTssFromAverage = (moving: Seconds, average: Bpm, profile: HeartRateProfile): number =>
  (100 * (moving / 3600) * trimpPerHour(reserveFraction(average, profile))) / thresholdHour(profile)

/** One run as the load maths needs it. `stream` wins over `averageHr` when both are present. */
export type LoadRun = {
  on: LocalDate
  moving: Seconds
  averageHr: Bpm | null
  stream: { time: readonly number[]; heartRate: readonly number[] } | null
}

export type ScoredRun = { on: LocalDate; tss: number | null; from: 'stream' | 'average' | null }

export const scoreRun = (run: LoadRun, profile: HeartRateProfile): ScoredRun => {
  if (run.stream && run.stream.heartRate.length === run.stream.time.length && run.stream.time.length > 1) {
    return { on: run.on, tss: hrTssFromStream(run.stream.time, run.stream.heartRate, profile), from: 'stream' }
  }
  if (run.averageHr !== null) return { on: run.on, tss: hrTssFromAverage(run.moving, run.averageHr, profile), from: 'average' }
  return { on: run.on, tss: null, from: null }
}

/** A day of the load chart. `tsb` is form: yesterday's CTL minus yesterday's ATL, so a hard day lowers tomorrow's form. */
export type LoadDay = { date: LocalDate; tss: number; ctl: number; atl: number; tsb: number }

const decay = (days: number) => 1 - Math.exp(-1 / days)

/**
 * Daily CTL, ATL and TSB from `from` to `to`, both included. Each day moves CTL by 1 - e^(-1/42) of the gap between
 * that day's total hrTSS and yesterday's CTL, and ATL likewise over 7 days. Load before `from` counts as zero, so CTL
 * is low until about six weeks of runs are in. Runs outside the range are ignored.
 */
export const trainingLoad = (runs: readonly { on: LocalDate; tss: number | null }[], from: LocalDate, to: LocalDate): LoadDay[] => {
  const span = daysBetween(from, to)
  if (span < 0) return []
  const daily = new Map<LocalDate, number>()
  for (const run of runs) if (run.tss !== null && run.on >= from && run.on <= to) daily.set(run.on, (daily.get(run.on) ?? 0) + run.tss)
  const days: LoadDay[] = []
  let ctl = 0
  let atl = 0
  for (let offset = 0; offset <= span; offset++) {
    const date = addDays(from, offset)
    const tss = daily.get(date) ?? 0
    const tsb = ctl - atl
    ctl += (tss - ctl) * decay(CTL_DAYS)
    atl += (tss - atl) * decay(ATL_DAYS)
    days.push({ date, tss, ctl, atl, tsb })
  }
  return days
}

export type FormBand = 'fresh' | 'neutral' | 'productive' | 'overreaching'

/** A rough reading of TSB for a runner, in the bands coaches commonly use. A guide, not a diagnosis. */
export const formBand = (tsb: number): FormBand => (tsb > 5 ? 'fresh' : tsb >= -10 ? 'neutral' : tsb >= -30 ? 'productive' : 'overreaching')
