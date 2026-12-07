import config from '@payload-config'
import {
  OPERATIONS,
  ownedBy,
  runView,
  STATUS,
  type AccessOf,
  type ApiError,
  type Dashboard,
  type Envelope,
  type InputOf,
  type OperationName,
  type OutputOf,
  type OwnerOnly,
} from '@erc/contract'
import { CLUB_TIME_ZONE, err, monthOf, ok, signInPath, todayIn, totalsOf, weekOf, type Carrier, type City, type CoachId, type RawInput, type Result } from '@erc/domain'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import { senderKeyOf } from '@/content/form-guard'

import { listRuns, recordManual, runsIn } from './activities'
import { claimAthlete, myAthlete, searchClaimable, setPhoto, setVisibility, startAthlete, updateProfile, type AthleteRefusal } from './athlete'
import {
  decideRequest,
  endCoaching,
  getAthleteRunDetail,
  getAthleteWeek,
  getCoachRoster,
  getMyCoaching,
  getMyWeekReview,
  requestCoach,
  saveWeekReview,
  submitCheckIn,
} from './coaching'
import { googleSignInOpen } from './google'
import { clearIntake, readAthleteIntake, readIntake, saveIntake } from './intake'
import { answerQuestion, askQuestion, coachQuestions, deleteReview, myReviews, writeReview, type AnswerRefusal, type QuestionRefusal, type ReviewRefusal } from './reviews'
import { readHomeCity, saveHomeCity } from './home-city'
import { commentOnNews, myNewsActivity, setNewsLike, type NewsRefusal } from './news'
import { readRunDetail } from './run-metrics'
import { emailSignInOpen, startSignIn, verifySignIn, type StartRefusal, type VerifyRefusal } from './sign-in'
import { listSessions, resolveSession, revokeOwnSession, revokeSession, SESSION_COOKIE, type MemberSession } from './session'
import { disconnectStrava, getStravaStatus, joinStravaWaitlist, setStravaCoachSharing, syncStravaActivities } from './strava'
import { readAthleteTrainingLoad, readTrainingLoad, saveHeartRateSettings } from './training-load'

export { STATUS }
export { emailSignInOpen, googleSignInOpen }

/** Sign-in is offered when at least one way in works. */
export const signInOpen = (): boolean => emailSignInOpen() || googleSignInOpen()

/**
 * Who is asking. `sender` is the keyed network hash the public forms use, for per-sender limits. An anonymous caller
 * who presented a token that no longer works is still anonymous, so an app with a stale token can start signing in
 * again; `rejectedToken` only changes what a member operation tells them.
 */
export type Caller = { kind: 'anonymous'; carrier: Carrier; sender: string; rejectedToken: boolean } | { kind: 'member'; session: MemberSession; sender: string }

export type CoachSession = MemberSession & { readonly coachId: CoachId }
type ContextFor<A> = A extends 'coach'
  ? { session: CoachSession; sender: string }
  : A extends 'member'
    ? { session: MemberSession; sender: string }
    : { caller: Caller }

/** Domain refusals map to an API code here and nowhere else. `invalid` and `unauthenticated` are `run`'s to raise. */
export type OpFailure = { code: Exclude<ApiError['code'], 'invalid' | 'unauthenticated'>; message: string }

export type Handler<K extends OperationName> = (ctx: ContextFor<AccessOf<K>>, input: InputOf<K>) => Promise<Result<OutputOf<K>, OpFailure>>

/** Total over OPERATIONS: a contract entry without an implementation fails the build. */
export type Implementations = { readonly [K in OperationName]: Handler<K> }

const START_REFUSALS: Record<StartRefusal, OpFailure> = {
  per_address: { code: 'rate_limited', message: 'We have sent several codes to this address in the last hour. Use the latest one, or try again later.' },
  per_sender: { code: 'rate_limited', message: 'We have had several sign-in requests from your connection in the last hour. Please try again later.' },
  too_many_failures: { code: 'rate_limited', message: 'Too many wrong codes have been entered for this address today. Please try again tomorrow.' },
  unavailable: { code: 'unavailable', message: 'We cannot send sign-in codes just now. Please try again in a few minutes.' },
}

const RUN_REFUSALS: Record<'too_many', OpFailure> = {
  too_many: { code: 'rate_limited', message: 'You have logged a lot of runs in the last hour. Please wait a while before logging more.' },
}

const VERIFY_REFUSALS: Record<VerifyRefusal, OpFailure> = {
  wrong_code: { code: 'forbidden', message: 'That code is not right, or it has expired. Check the email, or ask for a new code.' },
  locked: { code: 'rate_limited', message: 'That code has had too many wrong tries. Ask for a new code.' },
  suspended: { code: 'forbidden', message: 'This account is suspended. Contact the club if you think that is a mistake.' },
}

const ATHLETE_REFUSALS: Record<AthleteRefusal, OpFailure> = {
  claim_pending: { code: 'conflict', message: 'Your claim is waiting for a coach to review it. You can change the profile once it is approved.' },
  has_profile: { code: 'conflict', message: 'You already have an athlete profile.' },
  not_claimable: { code: 'not_found', message: 'That profile cannot be claimed. Search again, or start your own.' },
  claim_open: { code: 'conflict', message: 'Someone has already asked to claim that profile. If it is yours, contact the club.' },
  no_profile: { code: 'not_found', message: 'You have no athlete profile yet. Claim yours or start one.' },
  profile_rejected: { code: 'conflict', message: 'This profile was not approved. Claim your profile or start a new one.' },
  not_an_image: { code: 'unsupported_media_type', message: 'That file could not be read as an image. Upload a JPEG, PNG or WebP photo.' },
  busy: { code: 'conflict', message: 'Something changed while you were saving. Check your profile and try again.' },
}

const REVIEW_REFUSALS: Record<ReviewRefusal, OpFailure> = {
  no_subject: { code: 'not_found', message: 'That shoe or race is not listed any more.' },
  already_reviewed: { code: 'conflict', message: 'You have already reviewed this. Change your review instead of writing another.' },
  not_yours: { code: 'not_found', message: 'That review is not one you can change. If it was not approved, write a new one.' },
  too_many: { code: 'rate_limited', message: 'You have written a lot of reviews in the last hour. Please wait a while before writing more.' },
}

const QUESTION_REFUSALS: Record<QuestionRefusal, OpFailure> = {
  no_race: { code: 'not_found', message: 'That race is not listed any more.' },
  too_many: { code: 'rate_limited', message: 'You have asked a lot of questions in the last hour. Please wait a while before asking more.' },
}

const ANSWER_REFUSALS: Record<AnswerRefusal, OpFailure> = {
  no_question: { code: 'not_found', message: 'That question is not open for answers. Staff may have taken it down.' },
  answered_by_someone_else: { code: 'conflict', message: 'Someone else has already answered this question.' },
}

const NEWS_REFUSALS: Record<NewsRefusal, OpFailure> = {
  no_news: { code: 'not_found', message: 'That news item is not published any more.' },
  too_many: { code: 'rate_limited', message: 'You have left a lot of comments in the last hour. Please wait a while before writing more.' },
}

const athleteResult =<T>(result: Result<T, AthleteRefusal>, member: MemberSession['member']): Result<OwnerOnly<T>, OpFailure> =>
  result.ok ? ok(ownedBy(member, result.value)) : err(ATHLETE_REFUSALS[result.error])

const IMPLEMENTATIONS: Implementations = {
  signInStart: async ({ caller }, input) => {
    const payload = await getPayload({ config })
    const sent = await startSignIn(payload, input, caller.sender)
    return sent.ok ? sent : err(START_REFUSALS[sent.error])
  },
  signInVerify: async ({ caller }, input) => {
    const payload = await getPayload({ config })
    const issued = await verifySignIn(payload, input, caller.kind === 'member' ? caller.session.carrier : caller.carrier)
    return issued.ok ? issued : err(VERIFY_REFUSALS[issued.error])
  },
  signOut: async ({ session }) => {
    await revokeSession(await getPayload({ config }), session)
    return ok({ signedOut: true })
  },
  listSessions: async ({ session }) => {
    const items = await listSessions(await getPayload({ config }), session)
    return ok(ownedBy(session.member, { items }))
  },
  revokeSession: async ({ session }, input) => {
    const revoked = await revokeOwnSession(await getPayload({ config }), session, input.session)
    return revoked ? ok(ownedBy(session.member, { revoked: true })) : err({ code: 'not_found', message: 'That device is not in your list.' })
  },
  dashboard: async ({ session }) => {
    const payload = await getPayload({ config })
    const today = todayIn(CLUB_TIME_ZONE)
    const [week, month] = [weekOf(today), monthOf(today)]
    const [weekRuns, monthRuns, athlete, homeCity] = await Promise.all([
      runsIn(payload, session, week),
      runsIn(payload, session, month),
      myAthlete(payload, session),
      readHomeCity(payload, session.member),
    ])
    const dashboard: Dashboard = ownedBy(session.member, {
      member: { email: session.email, homeCity: homeCity?.slug ?? null },
      today,
      week: { ...week, totals: totalsOf(weekRuns) },
      month: { ...month, totals: totalsOf(monthRuns) },
      athlete,
    })
    return ok(dashboard)
  },
  setHomeCity: async ({ session }, input) => {
    await saveHomeCity(await getPayload({ config }), session.member, input.city)
    return ok(ownedBy(session.member, { homeCity: input.city }))
  },
  logRun: async ({ session }, input) => {
    const run = await recordManual(await getPayload({ config }), session, input)
    return run.ok ? ok(ownedBy(session.member, runView(run.value))) : err(RUN_REFUSALS[run.error])
  },
  listRuns: async ({ session }, input) => {
    const page = await listRuns(await getPayload({ config }), session, input.after)
    return ok(ownedBy(session.member, { items: page.items.map(runView), next: page.next }))
  },
  runDetail: async ({ session }, input) => {
    const detail = await readRunDetail((await getPayload({ config })).db.drizzle, { member: session.member, ...input })
    return detail ? ok(ownedBy(session.member, { ...detail, run: runView(detail.run) })) : err({ code: 'not_found', message: 'That run is not in your log.' })
  },
  myAthlete: async ({ session }) => ok(ownedBy(session.member, await myAthlete(await getPayload({ config }), session))),
  searchAthletes: async ({ session }, input) => {
    const found = await searchClaimable(await getPayload({ config }), session, input.q)
    return found.ok ? ok({ items: found.value }) : err({ code: 'rate_limited', message: 'You have searched a lot in the last hour. Please wait a while before searching again.' })
  },
  claimAthlete: async ({ session }, input) => athleteResult(await claimAthlete(await getPayload({ config }), session, input), session.member),
  startAthlete: async ({ session }, input) => athleteResult(await startAthlete(await getPayload({ config }), session, input), session.member),
  updateProfile: async ({ session }, input) => athleteResult(await updateProfile(await getPayload({ config }), session, input), session.member),
  setPhoto: async ({ session }, input) => athleteResult(await setPhoto(await getPayload({ config }), session, input.photo), session.member),
  setVisibility: async ({ session }, input) => athleteResult(await setVisibility(await getPayload({ config }), session, input), session.member),
  myCoaching: async ({ session }) => getMyCoaching(await getPayload({ config }), session.member),
  requestCoach: async ({ session }, input) => requestCoach(await getPayload({ config }), session.member, input.coachId),
  endCoaching: async ({ session }) => endCoaching(await getPayload({ config }), session.member, 'athlete'),
  submitCheckIn: async ({ session }, input) => submitCheckIn(await getPayload({ config }), session.member, input),
  myWeekReview: async ({ session }, input) => getMyWeekReview(await getPayload({ config }), session.member, input.weekStart),
  myIntake: async ({ session }) => ok(ownedBy(session.member, await readIntake(await getPayload({ config }), session.member))),
  saveIntake: async ({ session }, input) => ok(ownedBy(session.member, await saveIntake(await getPayload({ config }), session.member, input))),
  clearIntake: async ({ session }) => {
    await clearIntake(await getPayload({ config }), session.member)
    return ok(ownedBy(session.member, { cleared: true }))
  },
  roster: async ({ session }) => getCoachRoster(await getPayload({ config }), session.coachId),
  decideCoachingRequest: async ({ session }, input) => decideRequest(await getPayload({ config }), session.coachId, input.linkId, input.decision),
  athleteWeek: async ({ session }, input) => getAthleteWeek(await getPayload({ config }), session.coachId, input.athleteSlug, input.weekStart),
  athleteRunDetail: async ({ session }, input) =>
    getAthleteRunDetail(await getPayload({ config }), session.coachId, input.athleteSlug, { source: input.source, ref: input.ref }),
  athleteIntake: async ({ session }, input) => readAthleteIntake(await getPayload({ config }), session.coachId, input.athleteSlug),
  saveWeekReview: async ({ session }, input) => saveWeekReview(await getPayload({ config }), session.coachId, input.athleteSlug, input.weekStart, input),
  stravaStatus: async ({ session }) => {
    const payload = await getPayload({ config })
    const status = await getStravaStatus(payload, session.member)
    return ok(ownedBy(session.member, status))
  },
  syncStrava: async ({ session }) => {
    const payload = await getPayload({ config })
    const result = await syncStravaActivities(payload, session.member)
    if (!result.ok) {
      return err({ code: 'unavailable', message: result.error })
    }
    return ok(ownedBy(session.member, result.value))
  },
  disconnectStrava: async ({ session }) => {
    const payload = await getPayload({ config })
    await disconnectStrava(payload, session.member)
    return ok(ownedBy(session.member, { disconnected: true }))
  },
  joinStravaWaitlist: async ({ session }) => {
    const payload = await getPayload({ config })
    const result = await joinStravaWaitlist(payload, session.member)
    return ok(ownedBy(session.member, result))
  },
  setStravaCoachSharing: async ({ session }, input) =>
    ok(ownedBy(session.member, { shareWithCoach: await setStravaCoachSharing(await getPayload({ config }), session.member, input.share) })),
  trainingLoad: async ({ session }) => ok(ownedBy(session.member, await readTrainingLoad((await getPayload({ config })).db.drizzle, session.member))),
  saveHeartRate: async ({ session }, input) => ok(ownedBy(session.member, await saveHeartRateSettings((await getPayload({ config })).db.drizzle, session.member, input))),
  athleteTrainingLoad: async ({ session }, input) => readAthleteTrainingLoad(await getPayload({ config }), session.coachId, input.athleteSlug),
  writeReview: async ({ session }, input) => {
    const written = await writeReview(await getPayload({ config }), session.member, input)
    return written.ok ? ok(ownedBy(session.member, written.value)) : err(REVIEW_REFUSALS[written.error])
  },
  myReviews: async ({ session }) => ok(ownedBy(session.member, { items: await myReviews(await getPayload({ config }), session.member) })),
  deleteReview: async ({ session }, input) =>
    (await deleteReview(await getPayload({ config }), session.member, input.review))
      ? ok(ownedBy(session.member, { deleted: true }))
      : err({ code: 'not_found', message: 'That review is not in your list.' }),
  askQuestion: async ({ session }, input) => {
    const asked = await askQuestion(await getPayload({ config }), session.member, input)
    return asked.ok ? ok(ownedBy(session.member, asked.value)) : err(QUESTION_REFUSALS[asked.error])
  },
  coachQuestions: async ({ session }) => ok({ items: await coachQuestions(await getPayload({ config }), session.coachId) }),
  answerQuestion: async ({ session }, input) => {
    const answered = await answerQuestion(await getPayload({ config }), session.coachId, input)
    return answered.ok ? answered : err(ANSWER_REFUSALS[answered.error])
  },
  likeNews: async ({ session }, input) => {
    const liked = await setNewsLike(await getPayload({ config }), session.member, input)
    return liked.ok ? ok(ownedBy(session.member, liked.value)) : err(NEWS_REFUSALS[liked.error])
  },
  commentOnNews: async ({ session }, input) => {
    const commented = await commentOnNews(await getPayload({ config }), session.member, input)
    return commented.ok ? ok(ownedBy(session.member, commented.value)) : err(NEWS_REFUSALS[commented.error])
  },
  myNewsActivity: async ({ session }, input) => ok(ownedBy(session.member, await myNewsActivity(await getPayload({ config }), session.member, input.news))),
}

/**
 * The single door for member actions. Parses raw input with the contract's parser, refuses a member operation
 * without a session, and runs the handler. Server actions pass form fields, pages pass plain objects, and the HTTP
 * adapter passes the JSON body or query string. All three get the same validation and the same errors.
 */
export async function run<K extends OperationName>(name: K, caller: Caller, raw: RawInput): Promise<Envelope<OutputOf<K>>> {
  const spec = OPERATIONS[name]
  const parsed = spec.parse(raw)
  if (!parsed.ok) return { ok: false, error: { code: 'invalid', message: 'Check the highlighted fields.', fields: parsed.error } }
  const handler = IMPLEMENTATIONS[name] as Handler<K>
  let context: ContextFor<AccessOf<K>>
  if (spec.access === 'coach') {
    if (caller.kind !== 'member' || !caller.session.coachId) {
      return { ok: false, error: { code: 'forbidden', message: 'You must be a designated club coach to perform this action.' } }
    }
    context = { session: caller.session as CoachSession, sender: caller.sender } as ContextFor<AccessOf<K>>
  } else if (spec.access === 'member') {
    if (caller.kind !== 'member') {
      return { ok: false, error: { code: 'unauthenticated', message: caller.rejectedToken ? 'That token is not valid. Sign in again.' : 'Sign in to continue.' } }
    }
    context = { session: caller.session, sender: caller.sender } as ContextFor<AccessOf<K>>
  } else {
    context = { caller } as ContextFor<AccessOf<K>>
  }
  const result = await handler(context, parsed.value as InputOf<K>)
  return result.ok ? { ok: true, data: result.value } : { ok: false, error: result.error }
}

/** The caller behind the current page or server action: the session cookie, never a bearer. Cached per request. */
export const currentCaller = cache(async (): Promise<Caller> => {
  const [jar, requestHeaders] = await Promise.all([cookies(), headers()])
  const sender = senderKeyOf('sign-in', requestHeaders)
  const token = jar.get(SESSION_COOKIE)?.value
  const session = token ? await resolveSession(await getPayload({ config }), token, 'cookie') : null
  return session ? { kind: 'member', session, sender } : { kind: 'anonymous', carrier: 'cookie', sender, rejectedToken: token !== undefined }
})

/**
 * The signed-in member's home city, for public pages that rank races by it. Read per request and never cached across
 * requests, so one member's city cannot reach another visitor's page.
 */
export const viewerHomeCity = cache(async (): Promise<City | null> => {
  const caller = await currentCaller()
  return caller.kind === 'member' ? readHomeCity(await getPayload({ config }), caller.session.member) : null
})

/** For member-only pages: the member, or a redirect to sign in that brings them back to `returnTo` afterwards. */
export async function requireMember(returnTo?: string): Promise<Extract<Caller, { kind: 'member' }>> {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect(signInPath(returnTo))
  return caller
}

/** For `/coach` pages: the coach member, or a redirect. */
export async function requireCoach(): Promise<Extract<Caller, { kind: 'member' }> & { session: CoachSession }> {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  if (!caller.session.coachId) redirect('/me')
  return caller as Extract<Caller, { kind: 'member' }> & { session: CoachSession }
}

/** For `/api/v1`: the bearer token, never the cookie. A bearer that does not resolve leaves the caller anonymous. */
export async function bearerCaller(request: Request): Promise<Caller> {
  const sender = senderKeyOf('sign-in', request.headers)
  const authorization = request.headers.get('authorization')
  if (!authorization) return { kind: 'anonymous', carrier: 'bearer', sender, rejectedToken: false }
  const token = /^Bearer\s+(\S+)$/i.exec(authorization)?.[1]
  const session = token ? await resolveSession(await getPayload({ config }), token, 'bearer') : null
  return session ? { kind: 'member', session, sender } : { kind: 'anonymous', carrier: 'bearer', sender, rejectedToken: true }
}
