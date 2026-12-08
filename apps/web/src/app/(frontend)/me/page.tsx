import { randomUUID } from 'node:crypto'

import type { IntakeView, MyAthlete, MyCoachingView, PeriodTotals, StravaStatusView, TrainingLoadView } from '@erc/contract'
import {
  cityBySlug,
  formatDuration,
  formatKm,
  missingIntakeAnswers,
  runDetailPath,
  type CitySlug,
  type LocalDate,
  type Metres,
  type Seconds,
  type Totals,
} from '@erc/domain'
import type { Metadata } from 'next'
import React from 'react'

import { signOut, signOutDevice } from '@/members/actions'
import { requireMember, run } from '@/members/run'

import { CityOptions } from '../races/_components/near'

import { disconnectStravaAction, joinStravaWaitlistAction, setHomeCityAction, setStravaCoachSharingAction, syncStravaAction } from './actions'
import { HeartRateForm } from './heart-rate-form'
import { RunForm } from './run-form'
import { HowItWorks, LoadNeeds, LoadSummary, PoweredByStrava } from './training-load'

import './members.css'

export const metadata: Metadata = { title: 'My running', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ after?: string | string[]; strava?: string | string[]; city?: string | string[] }> }

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ''

const STRAVA_NOTICES: Record<string, { message: string; type: 'success' | 'alert' }> = {
  connected: {
    message: 'Strava connected! Your runs from the past 90 days have been synced.',
    type: 'success',
  },
  waitlisted: {
    message: "You've been added to the Strava pilot waitlist.",
    type: 'success',
  },
  denied: {
    message: 'Strava authorization was cancelled.',
    type: 'alert',
  },
  error: {
    message: 'An error occurred while connecting to Strava. Please try again.',
    type: 'alert',
  },
}

// A LocalDate is a calendar fact, so it is formatted as a UTC date and never shifted by the server's zone.
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const formatDay = (date: LocalDate | string) => day.format(new Date(`${date}T00:00:00Z`))

const paceOf = (distance: Metres, moving: Seconds) => `${formatDuration(Math.round(moving / (distance / 1000)) as Seconds)} /km`

// Session dates are instants, shown as club dates so a member in India reads the day they remember.
const clubDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const formatInstant = (instant: string) => clubDay.format(new Date(instant))

function Stat({ title, period }: { title: string; period: PeriodTotals }) {
  const { totals } = period
  return (
    <section className="member-stat" aria-labelledby={`stat-${period.kind}`}>
      <h2 id={`stat-${period.kind}`}>{title}</h2>
      <p className="member-stat-value">{formatKm(totals.distance)}</p>
      <p className="member-stat-detail">
        {totals.runs === 1 ? '1 run' : `${totals.runs} runs`}
        {totals.runs > 0 ? `, ${formatDuration(totals.moving)}` : ''}
        <br />
        {formatDay(period.first)} to {formatDay(period.last)}
      </p>
    </section>
  )
}

/** One line on where the member stands, with the way to the page that changes it. */
function AthleteSummary({ athlete }: { athlete: MyAthlete }) {
  const line =
    athlete.kind === 'claim_pending'
      ? `Your claim on ${athlete.athlete.name} is waiting for a coach to review it.`
      : athlete.kind === 'none'
        ? athlete.rejectedClaim
          ? `Your claim on ${athlete.rejectedClaim.athleteName} was not approved: ${athlete.rejectedClaim.reason}`
          : 'Claim the profile a coach made for you, or start one, to show your racing on the site.'
        : athlete.profile.moderation.state === 'submitted'
          ? `Your profile, ${athlete.profile.values.name}, is waiting for a coach to review it.`
          : athlete.profile.moderation.state === 'rejected'
            ? `Your profile was not approved: ${athlete.profile.moderation.reason}`
            : athlete.profile.publicPath
              ? `Your profile, ${athlete.profile.values.name}, is shown to club members.`
              : `Your profile, ${athlete.profile.values.name}, is hidden.`
  const pending = athlete.kind === 'profile' ? athlete.profile.changes.filter((change) => change.state === 'submitted').length : 0
  return (
    <section className="member-card" aria-labelledby="athlete">
      <h2 id="athlete">Athlete profile</h2>
      <p>
        {line}
        {pending > 0 ? ` ${pending === 1 ? 'One change is' : `${pending} changes are`} waiting for review.` : ''}{' '}
        <a href="/me/athlete">{athlete.kind === 'profile' ? 'Manage your profile' : 'Find or start your profile'}</a>
      </p>
    </section>
  )
}

const CITY_NOTICES: Record<string, { message: string; alert: boolean }> = {
  saved: { message: 'Saved.', alert: false },
  invalid: { message: 'Choose a city from the list.', alert: true },
}

/** The member's own city, used for "Races near you" here, on the race calendar and on the home page. */
function HomeCitySection({ homeCity, notice }: { homeCity: CitySlug | null; notice: string }) {
  const city = homeCity ? cityBySlug(homeCity) : null
  const outcome = CITY_NOTICES[notice]
  return (
    <section className="member-card" aria-labelledby="home-city">
      <h2 id="home-city">Home city</h2>
      <p className="member-note">
        {city ? (
          <>
            Races are measured from {city.name}. <a href={`/races?near=${city.slug}`}>See races near {city.name}</a>
          </>
        ) : (
          'Choose your city to see the races nearest you first. Only you, club staff, and a coach you share your intake with see it.'
        )}
      </p>
      <form className="member-form" action={setHomeCityAction}>
        {outcome ? (
          <p className={outcome.alert ? 'member-alert' : 'member-saved'} role={outcome.alert ? 'alert' : 'status'}>
            {outcome.message}
          </p>
        ) : null}
        <label className="member-field">
          <span>City</span>
          <select name="city" defaultValue={city?.slug ?? ''}>
            <CityOptions placeholder="No city" />
          </select>
        </label>
        <div className="member-row">
          <button className="button button-secondary" type="submit">
            Save city
          </button>
        </div>
      </form>
    </section>
  )
}

/**
 * The intake is filled in once, when a member joins, and kept up to date after. Until it is done, or while questions
 * added since are unanswered, it is the first thing on this page.
 */
function IntakeSection({ intake }: { intake: IntakeView | null }) {
  const missing = intake ? missingIntakeAnswers(intake.answers).length : 0
  if (intake && missing === 0) {
    return (
      <section className="member-card" aria-labelledby="intake">
        <h2 id="intake">Intake</h2>
        <p>
          Done{intake.shareWithCoach ? ' and shared with your coach' : ''}. <a href="/me/intake">View or update your answers</a>
        </p>
      </section>
    )
  }
  return (
    <section className="intake-prompt" aria-labelledby="intake">
      <h2 id="intake">{intake ? 'Finish your intake' : 'Fill in your intake'}</h2>
      <p>
        {intake
          ? `We have added ${missing === 1 ? 'a question' : `${missing} questions`} since you filled it in. Answer ${missing === 1 ? 'it' : 'them'} so your coach has the full picture.`
          : 'A one-time form about your running, habits, and health, so a coach starts from a real picture of you. It takes about five minutes and stays private unless you share it with your coach.'}
      </p>
      <p>
        <a className="button" href={intake ? '/me/intake?edit=1#intake-form' : '/me/intake'}>
          {intake ? 'Answer the new questions' : 'Start your intake'}
        </a>
      </p>
    </section>
  )
}

function CoachingSection({ coaching }: { coaching: MyCoachingView }) {
  const { link, coach, currentReview, currentCheckIn } = coaching
  const hasCoach = coach && link && (link.state === 'active' || link.state === 'requested')

  if (!hasCoach) {
    return (
      <section className="coaching-section" aria-labelledby="coaching-heading">
        <h2 id="coaching-heading">Coaching</h2>
        <div className="coaching-card coaching-card--empty">
          <div>
            <h3 className="coaching-card-title">Work with a club coach</h3>
            <p className="coaching-card-desc">
              Connect with an ERC coach to receive weekly reviews, training adjustments, and check-in feedback.
            </p>
          </div>
          <a href="/me/coaching" className="button button-secondary">
            Find a coach
          </a>
        </div>
      </section>
    )
  }

  const isActive = link.state === 'active'

  return (
    <section className="coaching-section" aria-labelledby="coaching-heading">
      <div className="coaching-header-row">
        <h2 id="coaching-heading">Coaching</h2>
        <a href="/me/coaching" className="coaching-manage-link">
          Manage coaching
        </a>
      </div>

      <div className="coaching-card">
        <div className="coaching-coach-row">
          {coach.photoUrl ? (
            <img src={coach.photoUrl} alt="" className="coaching-coach-photo" />
          ) : (
            <div className="coaching-coach-avatar" aria-hidden="true">
              {coach.name.slice(0, 1)}
            </div>
          )}
          <div className="coaching-coach-info">
            <div className="coaching-coach-name-row">
              <h3 className="coaching-coach-name">{coach.name}</h3>
              <span className={`coaching-status-badge ${isActive ? 'coaching-status-badge--active' : 'coaching-status-badge--pending'}`}>
                {isActive ? 'Active Coach' : 'Request Pending'}
              </span>
            </div>
            {coach.credentials ? <p className="coaching-coach-credentials">{coach.credentials}</p> : null}
          </div>
        </div>

        {isActive ? (
          <div className="coaching-checkin-status">
            <div className="coaching-checkin-text">
              <span className="coaching-subhead">This week&apos;s check-in</span>
              {currentCheckIn ? (
                <p className="coaching-checkin-submitted">
                  Submitted (Feeling: <strong>{currentCheckIn.feeling}</strong>
                  {currentCheckIn.niggles ? ` • Niggles noted` : ''})
                </p>
              ) : (
                <p className="coaching-checkin-missing">Not submitted yet for this week.</p>
              )}
            </div>
            <a href="/me/check-in" className="button button-secondary">
              {currentCheckIn ? 'Update check-in' : 'Submit check-in'}
            </a>
          </div>
        ) : (
          <p className="coaching-pending-note">
            Waiting for {coach.name} to accept your coaching request.
          </p>
        )}

        {isActive && currentReview && (currentReview.watch.length > 0 || currentReview.recommendations.length > 0 || currentReview.note) ? (
          <div className="coaching-review-card">
            <div className="coaching-review-header">
              <h4 className="coaching-review-title">Coach Weekly Review</h4>
              <span className="coaching-review-date">Week of {formatDay(currentReview.weekStart)}</span>
            </div>

            {currentReview.watch.length > 0 ? (
              <div className="coaching-review-group">
                <span className="coaching-review-label">Watch items</span>
                <ul className="coaching-pill-list">
                  {currentReview.watch.map((item, i) => (
                    <li key={i} className="coaching-pill coaching-pill--watch">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {currentReview.recommendations.length > 0 ? (
              <div className="coaching-review-group">
                <span className="coaching-review-label">Recommendations</span>
                <ul className="coaching-pill-list">
                  {currentReview.recommendations.map((item, i) => (
                    <li key={i} className="coaching-pill coaching-pill--reco">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {currentReview.note ? (
              <div className="coaching-review-group">
                <span className="coaching-review-label">Coach Note</span>
                <p className="coaching-review-note">{currentReview.note}</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}

function formatRelativeTime(instant: string): string {
  try {
    const diffMs = Date.now() - new Date(instant).getTime()
    if (isNaN(diffMs)) return clubDay.format(new Date(instant))
    const diffSec = Math.floor(diffMs / 1000)
    if (diffSec < 60) return 'just now'
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return `${diffMin} ${diffMin === 1 ? 'minute' : 'minutes'} ago`
    const diffHr = Math.floor(diffMin / 60)
    if (diffHr < 24) return `${diffHr} ${diffHr === 1 ? 'hour' : 'hours'} ago`
    const diffDays = Math.floor(diffHr / 24)
    if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`
    return clubDay.format(new Date(instant))
  } catch {
    return instant
  }
}

const totalsLine = (totals: Totals) =>
  totals.runs === 0 ? 'No runs' : `${formatKm(totals.distance)}, ${totals.runs === 1 ? '1 run' : `${totals.runs} runs`}, ${formatDuration(totals.moving)}`

/**
 * Strava's API terms let ERC show a member's Strava data to that member only, and to anyone else only with their
 * express consent. So nobody else sees it, except a coach the member chooses to share with, when the club allows it.
 */
function StravaSharing({ strava, coachName }: { strava: StravaStatusView; coachName: string | null }) {
  if (!strava.coachViewEnabled) return <p className="strava-desc">Only you see your Strava runs. Other members never do.</p>
  if (!coachName) {
    return (
      <p className="strava-desc">
        Only you see your Strava runs. Other members never do. Once you have a coach, you can choose to share them with your coach.
      </p>
    )
  }
  return (
    <form action={setStravaCoachSharingAction} className="member-form">
      <p className="strava-desc">
        {strava.shareWithCoach
          ? `You share your Strava runs and training load with ${coachName}. Other members never see them.`
          : `Only you see your Strava runs. Share them with ${coachName} so they can review your training? Other members never see them.`}
      </p>
      <input type="hidden" name="share" value={strava.shareWithCoach ? 'no' : 'yes'} />
      <div className="member-row">
        <button type="submit" className="button button-secondary">
          {strava.shareWithCoach ? `Stop sharing with ${coachName}` : `Share with ${coachName}`}
        </button>
      </div>
    </form>
  )
}

function StravaSection({ strava, coachName }: { strava: StravaStatusView; coachName: string | null }) {
  if (!strava.enabled) return null

  return (
    <section aria-labelledby="strava-heading" className="strava-section">
      <h2 id="strava-heading">Strava sync</h2>

      <div className="strava-card">
        {strava.status === 'disconnected' && !strava.isAtCap ? (
          <>
            <div className="strava-header">
              <div>
                <h3 className="strava-title">Connect with Strava</h3>
                <p className="strava-desc">
                  Sync your runs from Strava into your private ERC training log. Only you see them.
                </p>
              </div>
            </div>
            <div className="strava-actions">
              <a href="/api/v1/strava/connect" className="button btn-strava">
                Connect with Strava
              </a>
            </div>
          </>
        ) : null}

        {strava.status === 'disconnected' && strava.isAtCap ? (
          <>
            <div className="strava-banner strava-banner--info">
              <span>
                <strong>Strava Pilot at Capacity ({strava.connectedCount}/{strava.cap})</strong>
                <br />
                The Strava pilot is currently full. Join the waitlist to be notified when capacity expands.
              </span>
            </div>
            <div className="strava-actions">
              <form action={joinStravaWaitlistAction}>
                <button type="submit" className="button btn-strava">
                  Join Waitlist
                </button>
              </form>
            </div>
          </>
        ) : null}

        {strava.status === 'waitlisted' ? (
          <>
            <div className="strava-banner strava-banner--info">
              <span>
                <strong>You are on the Strava waitlist (#{strava.waitlistPosition ?? 1})</strong>
                <br />
                We will connect your account as soon as capacity expands in the pilot.
              </span>
            </div>
            <div className="strava-actions">
              <form action={disconnectStravaAction}>
                <button type="submit" className="button button-secondary">
                  Leave Waitlist
                </button>
              </form>
            </div>
          </>
        ) : null}

        {strava.status === 'connected' ? (
          <>
            <div className="strava-header">
              <div>
                <h3 className="strava-title">Strava Connected</h3>
                <p className="strava-meta">
                  Last synced: {strava.lastSyncedAt ? formatRelativeTime(strava.lastSyncedAt) : 'Never'}
                </p>
              </div>
              <span className="strava-badge strava-badge--connected">
                Connected (Athlete #{strava.athleteId})
              </span>
            </div>
            {strava.totals ? (
              <dl className="strava-totals">
                <div>
                  <dt>Last 28 days</dt>
                  <dd>{totalsLine(strava.totals.last28Days)}</dd>
                </div>
                <div>
                  <dt>This year</dt>
                  <dd>{totalsLine(strava.totals.yearToDate)}</dd>
                </div>
              </dl>
            ) : null}
            <StravaSharing strava={strava} coachName={coachName} />
            <div className="strava-actions">
              <form action={syncStravaAction}>
                <button type="submit" className="button btn-strava">
                  Sync Now
                </button>
              </form>
              <form action={disconnectStravaAction}>
                <button type="submit" className="button button-secondary">
                  Disconnect Strava
                </button>
              </form>
            </div>
          </>
        ) : null}
        <PoweredByStrava />
      </div>
    </section>
  )
}

function TrainingLoadSection({ view, sharedWith }: { view: TrainingLoadView; sharedWith: string | null }) {
  const { settings, recordedMax, load } = view
  const asText = (bpm: number | null) => (bpm === null ? '' : String(bpm))
  return (
    <section aria-labelledby="training-load" className="strava-section">
      <h2 id="training-load">Training load</h2>
      <p className="member-note">
        From the heart rate on your runs: how much training you are carrying, and how fresh you are. Only you
        {sharedWith ? ` and ${sharedWith}` : ''} see it.
      </p>
      {load.kind === 'ready' ? <LoadSummary load={load} who="you" /> : <LoadNeeds missing={load.missing} who="you" />}
      <HowItWorks />
      <div className="member-card">
        <h3 className="strava-title">Your heart rate</h3>
        <HeartRateForm
          initial={{ values: { resting: asText(settings.resting), max: asText(settings.max), threshold: asText(settings.threshold) } }}
          known={{
            ...(recordedMax ? { max: `Your runs recorded ${recordedMax}.` } : {}),
            ...(load.kind === 'ready' && load.profile.thresholdFrom === 'estimated' ? { threshold: `The estimate is ${load.profile.threshold}.` } : {}),
          }}
        />
      </div>
      <PoweredByStrava />
    </section>
  )
}

export default async function MePage({ searchParams }: Props) {
  const caller = await requireMember()
  const search = await searchParams
  const after = first(search.after)
  const cityNotice = first(search.city)
  const stravaNoticeKey = first(search.strava)
  const stravaNotice = stravaNoticeKey ? STRAVA_NOTICES[stravaNoticeKey] : null

  const [dashboard, runs, devices, coaching, strava, intake, load] = await Promise.all([
    run('dashboard', caller, {}),
    run('listRuns', caller, { after }),
    run('listSessions', caller, {}),
    run('myCoaching', caller, {}),
    run('stravaStatus', caller, {}),
    run('myIntake', caller, {}),
    run('trainingLoad', caller, {}),
  ])
  if (!dashboard.ok || !runs.ok || !devices.ok || !coaching.ok) {
    const failed = [dashboard, runs, devices, coaching].find((result) => !result.ok)
    return (
      <div className="page member-page">
        <h1>My running</h1>
        <p className="member-alert" role="alert">
          {failed && !failed.ok ? (failed.error.fields ? Object.values(failed.error.fields).join(' ') : failed.error.message) : ''}
        </p>
      </div>
    )
  }
  const stravaView = strava.ok ? strava.data : null
  const { week, month, today, member } = dashboard.data
  const activeCoach = coaching.data.link?.state === 'active' && coaching.data.coach ? coaching.data.coach.name : null
  // A failed intake read shows nothing rather than the prompt: asking someone to start what they finished is worse.
  const intakeDone = !intake.ok || (intake.data !== null && missingIntakeAnswers(intake.data.answers).length === 0)
  const intakeSection = intake.ok ? <IntakeSection intake={intake.data} /> : null
  const loadView = load.ok ? load.data : null
  const showLoad = loadView !== null && (stravaView?.status === 'connected' || (loadView.load.kind === 'ready' && loadView.load.scored > 0))
  return (
    <div className="page member-page">
      <header>
        <h1>My running</h1>
        <div className="member-lede">
          Signed in as {member.email}.{' '}
          <form className="member-signout" action={signOut}>
            <button type="submit">Sign out</button>
          </form>
        </div>
      </header>

      {stravaNotice ? (
        <aside
          className={`strava-banner ${stravaNotice.type === 'alert' ? 'strava-banner--error' : 'strava-banner--success'}`}
          role="status"
        >
          {stravaNotice.message}
        </aside>
      ) : null}

      {caller.session.coachId !== null ? (
        <aside className="coach-banner" aria-label="Coach navigation">
          <span>You are an ERC coach</span>
          <a href="/me/coach">Go to Coach Roster &rarr;</a>
        </aside>
      ) : null}

      {coaching.data.link?.state === 'active' && coaching.data.coach ? (
        <aside className="coach-banner" aria-label="Coach status">
          <span>Your Coach: <strong>{coaching.data.coach.name}</strong></span>
          <a href="/me/coaching">Manage coaching &rarr;</a>
        </aside>
      ) : null}

      {intakeDone ? null : intakeSection}

      <div className="member-stats">
        <Stat title="This week" period={week} />
        <Stat title="This month" period={month} />
      </div>

      <div className="member-grid">
        <AthleteSummary athlete={dashboard.data.athlete} />
        <HomeCitySection homeCity={member.homeCity} notice={cityNotice} />
      </div>

      {intakeDone ? intakeSection : null}

      <CoachingSection coaching={coaching.data} />

      {stravaView && stravaView.enabled ? <StravaSection strava={stravaView} coachName={activeCoach} /> : null}

      {showLoad ? (
        <TrainingLoadSection view={loadView} sharedWith={stravaView?.coachViewEnabled && stravaView.shareWithCoach && activeCoach ? activeCoach : null} />
      ) : null}

      <section className="member-card" aria-labelledby="log-run">
        <h2 id="log-run">Log a run</h2>
        <RunForm initial={{ ref: randomUUID(), values: { date: today, distanceKm: '', duration: '', note: '' } }} today={today} />
      </section>

      <section className="member-card" aria-labelledby="recent-runs">
        <h2 id="recent-runs">{after ? 'Older runs' : 'Recent runs'}</h2>
        {runs.data.items.length === 0 ? (
          <p className="member-note">{after ? 'No older runs.' : 'Nothing logged yet. Your first run goes above.'}</p>
        ) : (
          <ul className="member-runs">
            {runs.data.items.map((item) => (
              <li className="member-run" key={`${item.source}-${item.ref}`}>
                <span>
                  {item.source === 'strava' ? (
                    <a href={runDetailPath(item)}>
                      <time dateTime={item.on}>{formatDay(item.on)}</time>
                    </a>
                  ) : (
                    <time dateTime={item.on}>{formatDay(item.on)}</time>
                  )}
                </span>
                <span>{formatKm(item.distance as Metres)}</span>
                <span className="member-run-detail">
                  {formatDuration(item.moving as Seconds)}, {paceOf(item.distance as Metres, item.moving as Seconds)}
                  {item.source === 'strava' ? ', Strava' : null}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="member-row">
          {runs.data.next ? <a href={`/me?after=${encodeURIComponent(runs.data.next)}#recent-runs`}>Older runs</a> : null}
          {after ? <a href="/me#recent-runs">Back to recent runs</a> : null}
        </p>
      </section>

      <section className="member-card" aria-labelledby="devices">
        <h2 id="devices">Signed-in devices</h2>
        <p className="member-note">Signing out a device you no longer have ends its session straight away. Nothing else here changes.</p>
        <ul className="member-devices">
          {devices.data.items.map((device) => (
            <li className="member-device" key={device.id}>
              <span className="member-device-label">
                {device.label}
                {device.current ? <span className="member-device-current"> (this device)</span> : null}
              </span>
              <span className="member-device-detail">
                Signed in {formatInstant(device.createdAt)}, last used {formatInstant(device.lastSeenAt)}
              </span>
              {device.current ? null : (
                <form className="member-signout" action={signOutDevice}>
                  <input type="hidden" name="session" value={device.id} />
                  <button type="submit">Sign out this device</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
