import type { StravaStatusView } from '@erc/contract'
import { DISTANCE_CATEGORIES, formatDuration, formatFinishTime, formatKm, type Achievements, type RaceResult, type Totals } from '@erc/domain'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getAthleteProfile, type RaceSlugs } from '@/content/athletes'
import { currentCaller, requireMember, run } from '@/members/run'

import {
  Avatar,
  BackLink,
  categoryLabel,
  distanceLabel,
  formatResultDate,
  homeOf,
  Proof,
} from '../_components/athlete-parts'

import '../_components/athletes.css'

type Props = { params: Promise<{ slug: string }> }

const profileOf = async (params: Props['params']) => {
  const profile = await getAthleteProfile((await params).slug)
  if (!profile) notFound()
  return profile
}

const NOINDEX = { robots: { index: false, follow: false } } satisfies Metadata

/** A visitor who is not signed in learns nothing from the title either, not even whether the athlete exists. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if ((await currentCaller()).kind !== 'member') return { title: 'Athlete', ...NOINDEX }
  const { athlete } = await profileOf(params)
  return { title: athlete.name, description: `${athlete.name}, ${homeOf(athlete)}.`, ...NOINDEX }
}

/** The viewer's own Strava totals when this is their profile, else null: Strava's terms let no one else see them. */
async function ownStrava(caller: Awaited<ReturnType<typeof requireMember>>, slug: string): Promise<StravaStatusView | null> {
  const mine = await run('myAthlete', caller, {})
  if (!mine.ok || mine.data.kind !== 'profile' || mine.data.profile.slug !== slug) return null
  const strava = await run('stravaStatus', caller, {})
  return strava.ok && strava.data.totals ? strava.data : null
}

export default async function AthletePage({ params }: Props) {
  const caller = await requireMember(`/athletes/${encodeURIComponent((await params).slug)}`)
  const profile = await profileOf(params)
  const { athlete, record, raceSlugs } = profile
  const strava = await ownStrava(caller, athlete.slug)
  const facts = [homeOf(athlete), ...(athlete.runningSince ? [`Running since ${athlete.runningSince}`] : [])]

  return (
    <article className="page athlete-page">
      <header className="athlete-head">
        <BackLink href="/athletes">All athletes</BackLink>
        <div className="athlete-identity">
          <Avatar athlete={athlete} size="profile" />
          <div>
            <h1>{athlete.name}</h1>
            <p className="athlete-home">{facts.join(' · ')}</p>
          </div>
        </div>
        {athlete.bio ? <p className="athlete-bio">{athlete.bio}</p> : null}
      </header>

      {strava?.totals ? <OwnStrava last28Days={strava.totals.last28Days} yearToDate={strava.totals.yearToDate} /> : null}

      {record.visibility === 'hidden' ? (
        <p className="empty">{athlete.name} keeps their race results private.</p>
      ) : record.results.length === 0 ? (
        <p className="empty">No results yet. ERC coaches add results after races.</p>
      ) : (
        <>
          <PersonalBests achievements={record.achievements} results={record.results} raceSlugs={raceSlugs} />
          <UltraFinishes finishes={record.achievements.ultraFinishes} />
          <ResultList results={record.results} raceSlugs={raceSlugs} />
        </>
      )}
    </article>
  )
}

const totalsText = (totals: Totals) =>
  totals.runs === 0 ? 'No runs' : `${formatKm(totals.distance)} in ${totals.runs === 1 ? '1 run' : `${totals.runs} runs`}, ${formatDuration(totals.moving)}`

function OwnStrava({ last28Days, yearToDate }: { last28Days: Totals; yearToDate: Totals }) {
  return (
    <section className="athlete-strava" aria-labelledby="strava-heading">
      <h2 id="strava-heading">Your Strava running</h2>
      <p className="athlete-strava-note">
        Only you see this. Strava’s terms do not let ERC show your Strava data to other members.
      </p>
      <dl>
        <div>
          <dt>Last 28 days</dt>
          <dd>{totalsText(last28Days)}</dd>
        </div>
        <div>
          <dt>This year</dt>
          <dd>{totalsText(yearToDate)}</dd>
        </div>
      </dl>
      <p className="athlete-strava-note">Powered by Strava</p>
    </section>
  )
}

function EventName({ result, raceSlugs }: { result: RaceResult; raceSlugs: RaceSlugs }) {
  const slug = result.race === null ? undefined : raceSlugs[result.race]
  return slug ? <a href={`/races/${slug}`}>{result.eventName}</a> : <>{result.eventName}</>
}

function PersonalBests({ achievements, results, raceSlugs }: { achievements: Achievements; results: readonly RaceResult[]; raceSlugs: RaceSlugs }) {
  const byId = new Map(results.map((result) => [result.id, result]))
  const bests = DISTANCE_CATEGORIES.flatMap(({ key, label }) => {
    const best = achievements.bests[key]
    const result = best && byId.get(best.result)
    return best && result ? [{ key, label, best, result }] : []
  })
  if (bests.length === 0) return null
  return (
    <section aria-labelledby="bests-heading">
      <h2 id="bests-heading">Personal bests</h2>
      <ul className="best-list">
        {bests.map(({ key, label, best, result }) => (
          <li key={key} className="best">
            <span className="best-distance">{label}</span>
            <span className="finish-time best-time">{formatFinishTime(best.time)}</span>
            <Proof verified={best.verified} />
            <span className="best-event">
              <EventName result={result} raceSlugs={raceSlugs} />, {formatResultDate(result.date)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function UltraFinishes({ finishes }: { finishes: Achievements['ultraFinishes'] }) {
  if (finishes.length === 0) return null
  return (
    <section aria-labelledby="ultras-heading">
      <h2 id="ultras-heading">Ultra finishes</h2>
      <ul className="ultra-list">
        {finishes.map((finish) => (
          <li key={`${finish.date}-${finish.category}-${finish.eventName}`}>
            <span className="ultra-category">{categoryLabel(finish.category)}</span>
            <span>
              {finish.eventName}, {formatResultDate(finish.date)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function SourceLink({ provenance }: { provenance: RaceResult['provenance'] }) {
  const url = provenance.kind === 'official' ? provenance.timingUrl : provenance.evidenceUrl
  if (!url) return null
  return (
    <a className="result-source" href={url} rel="noopener nofollow">
      {provenance.kind === 'official' ? 'Official timing' : 'Evidence'}
    </a>
  )
}

function ResultList({ results, raceSlugs }: { results: readonly RaceResult[]; raceSlugs: RaceSlugs }) {
  return (
    <section aria-labelledby="results-heading">
      <h2 id="results-heading">Results</h2>
      <ol className="result-list">
        {results.map((result) => (
          <li key={result.id} className="result">
            <span className="result-date">{formatResultDate(result.date)}</span>
            <span className="result-event">
              <EventName result={result} raceSlugs={raceSlugs} />
            </span>
            <span className="result-distance">{distanceLabel(result.category, result.distance)}</span>
            <span className="finish-time result-time">{formatFinishTime(result.time)}</span>
            <Proof verified={result.provenance.kind === 'official'} />
            <SourceLink provenance={result.provenance} />
          </li>
        ))}
      </ol>
    </section>
  )
}
