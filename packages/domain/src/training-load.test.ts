import { describe, expect, it } from 'vitest'

import type { LocalDate, Seconds } from './primitives'
import type { Bpm } from './run-metrics'
import {
  formBand,
  heartRateProfile,
  hrTssFromAverage,
  hrTssFromStream,
  parseHeartRateSettings,
  scoreRun,
  trainingLoad,
  type HeartRateProfile,
} from './training-load'

const bpm = (value: number) => value as Bpm
const day = (value: string) => value as LocalDate

/** Resting 50, max 190, threshold 169: 85% of the 140-beat reserve. */
const profile: HeartRateProfile = { resting: bpm(50), max: bpm(190), threshold: bpm(169), maxFrom: 'entered', thresholdFrom: 'entered' }

const steady = (seconds: number, hr: number, step = 1) => ({
  time: Array.from({ length: seconds / step + 1 }, (_, i) => i * step),
  heartRate: Array.from({ length: seconds / step + 1 }, () => hr),
})

describe('hrTSS', () => {
  it('scores one hour at threshold as 100, from a stream or an average', () => {
    const { time, heartRate } = steady(3600, 169)
    expect(hrTssFromStream(time, heartRate, profile)).toBeCloseTo(100, 6)
    expect(hrTssFromAverage(3600 as Seconds, bpm(169), profile)).toBeCloseTo(100, 6)
  })

  it('scales with time and grows faster than heart rate', () => {
    const half = hrTssFromAverage(1800 as Seconds, bpm(169), profile)
    const easy = hrTssFromAverage(3600 as Seconds, bpm(130), profile)
    const hard = hrTssFromAverage(3600 as Seconds, bpm(180), profile)
    expect(half).toBeCloseTo(50, 6)
    // x = 80/140 for easy, 130/140 for hard: Banister's weighting puts easy near 39 and hard near 127.
    expect(easy).toBeCloseTo((100 * (80 / 140) * Math.exp(1.92 * (80 / 140))) / ((119 / 140) * Math.exp(1.92 * (119 / 140))), 6)
    expect([Math.round(easy), Math.round(hard)]).toEqual([39, 127])
  })

  it('clamps heart rate below resting to no load and above max to the max', () => {
    expect(hrTssFromAverage(3600 as Seconds, bpm(40), profile)).toBe(0)
    expect(hrTssFromAverage(3600 as Seconds, bpm(210), profile)).toBeCloseTo(hrTssFromAverage(3600 as Seconds, bpm(190), profile), 6)
  })

  it('skips pauses longer than 30 seconds and missing samples', () => {
    const paused = { time: [0, 1800, 1801], heartRate: [169, 169, 169] }
    expect(hrTssFromStream(paused.time, paused.heartRate, profile)).toBeCloseTo(100 / 3600, 6)
    const gappy = { time: [0, 10, 20], heartRate: [169, 0, 169] }
    expect(hrTssFromStream(gappy.time, gappy.heartRate, profile)).toBeCloseTo((100 * 10) / 3600, 6)
  })

  it('prefers the stream, falls back to the average, and leaves a run without heart rate unscored', () => {
    const base = { on: day('2026-12-01'), moving: 3600 as Seconds }
    expect(scoreRun({ ...base, averageHr: bpm(130), stream: steady(3600, 169) }, profile).from).toBe('stream')
    expect(scoreRun({ ...base, averageHr: bpm(169), stream: null }, profile)).toEqual({ on: base.on, tss: expect.closeTo(100, 6), from: 'average' })
    expect(scoreRun({ ...base, averageHr: null, stream: null }, profile)).toEqual({ on: base.on, tss: null, from: null })
  })
})

describe('trainingLoad', () => {
  it('holds CTL and ATL at a steady daily load once both have converged', () => {
    const from = day('2026-01-01')
    const runs = Array.from({ length: 400 }, (_, i) => ({ on: (new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)) as LocalDate, tss: 50 }))
    const days = trainingLoad(runs, from, day('2027-02-04'))
    const last = days[days.length - 1]!
    expect(last.ctl).toBeCloseTo(50, 1)
    expect(last.atl).toBeCloseTo(50, 6)
    expect(last.tsb).toBeCloseTo(0, 1)
  })

  it('moves CTL by 1 - e^(-1/42) and ATL by 1 - e^(-1/7) of one day of load, and leaves that day form unchanged', () => {
    const [first, second] = trainingLoad([{ on: day('2026-12-01'), tss: 100 }], day('2026-12-01'), day('2026-12-02'))
    expect(first).toEqual({ date: '2026-12-01', tss: 100, ctl: expect.closeTo(100 * (1 - Math.exp(-1 / 42)), 9), atl: expect.closeTo(100 * (1 - Math.exp(-1 / 7)), 9), tsb: 0 })
    expect(second!.tsb).toBeCloseTo(first!.ctl - first!.atl, 9)
    expect(second!.tsb).toBeLessThan(0)
  })

  it('adds two runs on one day and ignores unscored runs and runs outside the range', () => {
    const days = trainingLoad(
      [
        { on: day('2026-12-02'), tss: 40 },
        { on: day('2026-12-02'), tss: 30 },
        { on: day('2026-12-02'), tss: null },
        { on: day('2026-11-30'), tss: 500 },
      ],
      day('2026-12-01'),
      day('2026-12-03'),
    )
    expect(days.map((d) => [d.date, d.tss])).toEqual([
      ['2026-12-01', 0],
      ['2026-12-02', 70],
      ['2026-12-03', 0],
    ])
  })

  it('returns nothing for a range that ends before it starts', () => {
    expect(trainingLoad([], day('2026-12-03'), day('2026-12-01'))).toEqual([])
  })

  it('reads form in the usual bands', () => {
    expect([12, 5, -10, -11, -30, -31].map(formBand)).toEqual(['fresh', 'neutral', 'neutral', 'productive', 'productive', 'overreaching'])
  })
})

describe('heart rate settings', () => {
  it('takes each number as text or a number, and leaves an empty one null', () => {
    expect(parseHeartRateSettings({ resting: '52', max: 188, threshold: '' })).toEqual({ ok: true, value: { resting: 52, max: 188, threshold: null } })
  })

  it('refuses numbers out of range, decimals, and an impossible order', () => {
    expect(parseHeartRateSettings({ resting: '20' })).toEqual({ ok: false, error: { resting: 'Enter your resting heart rate as beats a minute, from 30 to 110.' } })
    expect(parseHeartRateSettings({ max: '185.5' }).ok).toBe(false)
    expect(parseHeartRateSettings({ resting: '100', max: '130' })).toEqual({ ok: false, error: { max: 'Your maximum should be at least 40 beats above your resting heart rate. Check both.' } })
    expect(parseHeartRateSettings({ resting: '60', threshold: '55' }).ok).toBe(false)
    expect(parseHeartRateSettings({ max: '180', threshold: '185' }).ok).toBe(false)
  })

  it('needs resting, falls back to the recorded max, and estimates threshold at 85% of the reserve', () => {
    expect(heartRateProfile({ resting: null, max: bpm(190), threshold: null }, null)).toEqual({ ok: false, error: 'no_resting' })
    expect(heartRateProfile({ resting: bpm(50), max: null, threshold: null }, null)).toEqual({ ok: false, error: 'no_max' })
    expect(heartRateProfile({ resting: bpm(50), max: null, threshold: null }, bpm(190))).toEqual({
      ok: true,
      value: { resting: 50, max: 190, threshold: 169, maxFrom: 'recorded', thresholdFrom: 'estimated' },
    })
    expect(heartRateProfile({ resting: bpm(50), max: bpm(185), threshold: bpm(165) }, bpm(199))).toEqual({
      ok: true,
      value: { resting: 50, max: 185, threshold: 165, maxFrom: 'entered', thresholdFrom: 'entered' },
    })
  })

  it('ignores an entered threshold the recorded max has overtaken', () => {
    const resolved = heartRateProfile({ resting: bpm(50), max: null, threshold: bpm(175) }, bpm(170))
    expect(resolved.ok && [resolved.value.threshold, resolved.value.thresholdFrom]).toEqual([152, 'estimated'])
  })
})
