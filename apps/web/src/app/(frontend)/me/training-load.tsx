import type { TrainingLoad } from '@erc/contract'
import { addDays, CTL_DAYS, daysBetween, formBand, type FormBand, type LocalDate } from '@erc/domain'
import React from 'react'

const BAND: Record<FormBand, { label: string; text: string }> = {
  fresh: { label: 'Fresh', text: 'Well rested. Good going into a race; weeks here mean fitness is slipping.' },
  neutral: { label: 'Balanced', text: 'Training and recovery are in step.' },
  productive: { label: 'Building', text: 'Carrying the tiredness that builds fitness. Watch sleep and niggles.' },
  overreaching: { label: 'Overreaching', text: 'Much more load than you are used to. Ease off before it becomes injury or illness.' },
}

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })
const signed = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0, signDisplay: 'exceptZero' })
const weekDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatWeek = (date: LocalDate) => weekDay.format(new Date(`${date}T00:00:00Z`))

type Ready = Extract<TrainingLoad, { kind: 'ready' }>

function Tile({ title, value, children }: { title: string; value: string; children: React.ReactNode }) {
  return (
    <div className="load-tile">
      <dt>{title}</dt>
      <dd className="load-tile-value">{value}</dd>
      <dd className="load-tile-note">{children}</dd>
    </div>
  )
}

/** Fitness, fatigue and form today, the last eight weeks of load, and what the numbers rest on. Read-only. */
export function LoadSummary({ load, who }: { load: Ready; who: 'you' | string }) {
  const { today, weeks, profile } = load
  const band = BAND[formBand(today.tsb)]
  const busiest = Math.max(1, ...weeks.map((week) => week.tss))
  const settling = load.firstRun !== null && daysBetween(load.firstRun, today.date) < CTL_DAYS
  const yours = who === 'you'

  return (
    <div className="load-summary">
      <dl className="load-tiles">
        <Tile title="Fitness (CTL)" value={whole.format(today.ctl)}>
          Average daily load over about six weeks. Rises slowly with steady training.
        </Tile>
        <Tile title="Fatigue (ATL)" value={whole.format(today.atl)}>
          Average daily load over about a week. Jumps after hard days, drops with rest.
        </Tile>
        <Tile title="Form (TSB)" value={signed.format(today.tsb)}>
          <strong>{band.label}.</strong> {band.text}
        </Tile>
      </dl>

      <figure className="load-weeks">
        <figcaption>Load each week (hrTSS)</figcaption>
        <ol>
          {weeks.map((week) => (
            <li key={week.first}>
              <span className="load-week-label">{formatWeek(week.first)}</span>
              <span className="load-week-bar" aria-hidden="true">
                <span style={{ inlineSize: `${(week.tss / busiest) * 100}%` }} />
              </span>
              <span className="load-week-value">
                {whole.format(week.tss)}
                <span className="visually-hidden">
                  {' '}
                  from {week.runs === 1 ? '1 run' : `${week.runs} runs`}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </figure>

      <p className="member-note">
        {load.scored === 1 ? '1 run' : `${load.scored} runs`} with heart rate in the last six months
        {load.unscored > 0 ? `; ${load.unscored === 1 ? '1 run has no heart rate and counts' : `${load.unscored} runs have no heart rate and count`} as zero` : ''}.
        {settling && load.firstRun
          ? ` Fitness needs about six weeks of runs to settle, so it reads low until ${formatWeek(addDays(load.firstRun, CTL_DAYS))}.`
          : ''}{' '}
        Worked out with resting {profile.resting}, maximum {profile.max}
        {profile.maxFrom === 'recorded' ? ` (the highest ${yours ? 'your' : 'their'} runs recorded)` : ''}, and threshold {profile.threshold}
        {profile.thresholdFrom === 'estimated' ? ' (estimated)' : ''}.
      </p>
    </div>
  )
}

export function LoadNeeds({ missing, who }: { missing: 'resting' | 'max'; who: 'you' | string }) {
  if (who !== 'you') {
    return (
      <p className="member-note">
        {missing === 'resting'
          ? `${who} has not entered a resting heart rate yet, so their training load cannot be worked out.`
          : `${who} has no maximum heart rate yet: they can enter one, or sync a run that recorded heart rate.`}
      </p>
    )
  }
  return (
    <p className="member-note">
      {missing === 'resting'
        ? 'Enter your resting heart rate below to see your training load.'
        : 'Enter your maximum heart rate below, or sync a run that recorded heart rate, to see your training load.'}
    </p>
  )
}

export function HowItWorks() {
  return (
    <details className="load-how">
      <summary>How these numbers are worked out</summary>
      <p>
        Each run gets a heart-rate training stress score (hrTSS): every few seconds of the run counts for more the closer
        heart rate is to maximum, using Banister’s TRIMP formula, scaled so that one hour at threshold heart rate scores
        100. A run with only an average heart rate uses that average for its whole moving time.
      </p>
      <p>
        Fitness (CTL) is a 42-day weighted average of daily hrTSS, fatigue (ATL) a 7-day one, and form (TSB) is
        yesterday’s fitness minus yesterday’s fatigue. These are estimates for planning training, not medical measures.
      </p>
      <p>
        Heart-rate variability (HRV) and sleep stages are not here because Strava does not share them. They would need
        a phone app reading Apple Health or Health Connect, or Garmin’s health API.
      </p>
    </details>
  )
}

export function PoweredByStrava() {
  return <p className="strava-powered">Powered by Strava</p>
}
