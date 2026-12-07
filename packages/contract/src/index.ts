import {
  CLUB_TIME_ZONE,
  err,
  firstOf,
  isUuid,
  ok,
  parseAthleteSearch,
  parseCheckIn,
  parseHomeCity,
  parseHeartRateSettings,
  parseClaim,
  parseIntakeSubmission,
  parseLocalDate,
  parseManualEntry,
  parseNewProfile,
  parsePhoto,
  parseProfileEdit,
  parseRevokeSession,
  parseSlug,
  parseVisibilityEdit,
  parseSignInStart,
  parseSignInVerify,
  parseActivityKey,
  parseAnswerQuestion,
  parseAskQuestion,
  parseNewsComment,
  parseNewsLike,
  parseNewsRef,
  parseReviewRef,
  parseWriteReview,
  parseStoredRef,
  parseWeekReview,
  todayIn,
  type Activity,
  type ActivityKey,
  type ActivitySource,
  type BestEffort,
  type Bpm,
  type ChartSeries,
  type HeartRateProfile,
  type HeartRateSettings,
  type LoadDay,
  type AthleteCheckIn,
  type AthleteVisibility,
  type Brand,
  type CoachId,
  type CoachingDecision,
  type CoachingLink,
  type CoachingLinkState,
  type CitySlug,
  type Email,
  type FieldErrors,
  type Id,
  type IntakeAnswers,
  type Lap,
  type Instant,
  type LocalDate,
  type MemberId,
  type Period,
  type ProfileValues,
  type Rating,
  type RawInput,
  type ReviewSubjectKind,
  type Result,
  type ReviewedField,
  type RunDetail,
  type RunMetrics,
  type Slug,
  type SourceRef,
  type Split,
  type Subdivision,
  type Totals,
  type WatchFlag,
  type WeeklySummary,
  type WeekReviewInput,
  type ZoneTime,
} from '@erc/domain'

export const API_BASE = '/api/v1'

export type ApiErrorCode = 'unauthenticated' | 'forbidden' | 'not_found' | 'invalid' | 'too_large' | 'unsupported_media_type' | 'conflict' | 'rate_limited' | 'unavailable'

/** The only error shape. `fields` is present only for `invalid`, keyed like the input. */
export type ApiError = { code: ApiErrorCode; message: string; fields?: FieldErrors }
export type Envelope<T> = { ok: true; data: T } | { ok: false; error: ApiError }

export const STATUS: Readonly<Record<ApiErrorCode, number>> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  invalid: 422,
  too_large: 413,
  unsupported_media_type: 415,
  conflict: 409,
  rate_limited: 429,
  unavailable: 503,
}

/** Opaque to clients; the server encodes the sort key. */
export type Cursor = Brand<string, 'Cursor'>
export type Page<T> = { items: readonly T[]; next: Cursor | null }

/** The sort key behind a runs cursor: the position of the last run shown, newest first. */
export type RunCursor = { on: LocalDate; loggedAt: Instant; ref: SourceRef }

// Both Node and browsers have these; declared here because the package compiles with no DOM or Node lib.
declare const btoa: (text: string) => string
declare const atob: (text: string) => string
/** A file to send. React Native, browsers and Node all give fetch a Blob for a file part. */
export type Blob = { readonly size: number; readonly type: string }
type MultipartBody = { append(name: string, value: string | Blob): void }
declare const FormData: new () => MultipartBody

// The three parts are a date, an ISO instant and a ref, all ASCII, so base64 of the text itself is enough.
const toBase64Url = (text: string) => btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

const fromBase64Url = (text: string): string | null => {
  // A length one past a multiple of four is not base64 at all, and atob throws on it.
  if (!/^[A-Za-z0-9_-]{1,512}$/.test(text) || text.length % 4 === 1) return null
  const decoded = atob(text.replace(/-/g, '+').replace(/_/g, '/'))
  return /^[\x21-\x7e]+$/.test(decoded) ? decoded : null
}

export const encodeRunCursor = (run: Pick<Activity, 'on' | 'loggedAt' | 'ref'>): Cursor => toBase64Url(`${run.on}|${run.loggedAt}|${run.ref}`) as Cursor

/**
 * Every part must round-trip: a real calendar date, an instant exactly as the server writes it, and a source ref. A
 * cursor is then a parsed value by the time it is a query parameter, and the database only ever sees well-formed ones.
 */
export const parseRunCursor = (raw: string): Result<RunCursor, 'not_a_cursor'> => {
  const parts = fromBase64Url(raw)?.split('|')
  if (!parts || parts.length !== 3) return err('not_a_cursor')
  const [onText = '', loggedAt = '', refText = ''] = parts
  const on = parseLocalDate(onText)
  const ref = parseStoredRef(refText)
  const instant = Date.parse(loggedAt)
  if (!on.ok || !ref.ok || Number.isNaN(instant) || new Date(instant).toISOString() !== loggedAt) return err('not_a_cursor')
  return ok({ on: on.value, loggedAt: loggedAt as Instant, ref: ref.value })
}

export type SessionToken = Brand<string, 'SessionToken'>
/** Returned by every sign-in. The web sets it as an HttpOnly cookie; an app keeps it in secure storage and sends it as a bearer token. */
export type IssuedSession = { token: SessionToken; expiresAt: Instant }

declare const ownerOnly: unique symbol
/**
 * Data only the member it describes may receive. A public operation whose output contains one does not compile, see
 * `PublicSafe`.
 */
export type OwnerOnlyMark = { readonly [ownerOnly]: MemberId }
export type OwnerOnly<T> = T & OwnerOnlyMark

/** The only way to build owner-only data: server code names the member whose session it holds. */
export const ownedBy = <T>(_member: MemberId, value: T): OwnerOnly<T> => value as OwnerOnly<T>

export type Method = 'GET' | 'POST'
export type Access = 'anyone' | 'member' | 'coach'

type HasOwnerOnly<T> = T extends OwnerOnlyMark
  ? true
  : T extends readonly (infer U)[]
    ? HasOwnerOnly<U>
    : T extends object
      ? true extends { [K in keyof T]-?: HasOwnerOnly<T[K]> }[keyof T]
        ? true
        : false
      : false

/** An operation anyone may call cannot return owner-only data: its output type collapses to `never`. */
export type PublicSafe<A extends Access, O> = A extends 'anyone' ? (HasOwnerOnly<O> extends true ? never : O) : O

export type Operation<A extends Access, F extends RawInput, I, O> = {
  method: Method
  /** Relative to API_BASE. GET input travels as the query string, POST input as a JSON body unless `body` says otherwise. */
  path: `/${string}`
  /** A POST that carries a file sends `multipart/form-data` instead of JSON. */
  body?: 'multipart'
  access: A
  /** A domain parser. The web form, the HTTP body and an app's own form validation all run this one function. */
  parse: (raw: RawInput) => Result<I, FieldErrors>
  /** Phantom; the raw fields a client sends. */
  fields: (f: F) => F
  /** Phantom; the output type. */
  output: (o: O) => O
}

const op = <A extends Access, F extends RawInput, I, O>(spec: Operation<A, F, I, PublicSafe<A, O>>) => spec
const phantom =
  <T>() =>
  (value: T) =>
    value
const noInput = (_raw: RawInput): Result<Record<string, never>, FieldErrors> => ok({})

export type RunView = { source: ActivitySource; ref: string; on: string; distance: number; moving: number; loggedAt: Instant; note?: string | null }

const runView = (run: Activity & { note?: string | null }): RunView => ({
  source: run.source,
  ref: run.ref,
  on: run.on,
  distance: run.distance,
  moving: run.moving,
  loggedAt: run.loggedAt,
  ...(run.note !== undefined && run.note !== null ? { note: run.note } : {}),
})
export { runView }

/**
 * One run in full. `metrics` is null until a source has measured more than distance and time; `charts` and `zones`
 * need streams. `zones` uses a maximum heart rate estimated from the athlete's own highest recorded maximum in the
 * last 12 months, so it is labelled as an estimate. `syncing` is true while fetches for this run are still queued.
 */
export type RunDetailView = {
  run: RunView
  metrics: (RunMetrics & Pick<RunDetail, 'calories' | 'deviceName'>) | null
  splits: readonly Split[]
  laps: readonly Lap[]
  bestEfforts: readonly BestEffort[]
  charts: ChartSeries | null
  zones: { estimatedMaxHr: number; zones: readonly ZoneTime[] } | null
  syncing: boolean
}

const parseRunKey = (raw: RawInput): Result<ActivityKey, FieldErrors> => {
  const key = parseActivityKey(raw.source, raw.ref)
  return key.ok ? key : err({ ref: 'That run link is not valid.' })
}

export type CoachReviewView = {
  weekStart: string
  watch: readonly string[]
  recommendations: readonly string[]
  note: string | null
  sharedAt?: Instant | string
}

export type CoachingCoach = {
  id: number
  name: string
  slug: string
  credentials?: string | null
  photoUrl?: string | null
  bio?: string | null
}

export type MyCoachingView = {
  link: CoachingLink | null
  coach: CoachingCoach | null
  availableCoaches?: readonly CoachingCoach[]
  currentReview?: CoachReviewView | null
  currentCheckIn?: AthleteCheckIn | null
}

export type CoachRosterItem = {
  linkId: string
  athleteMember: string
  athleteName: string
  athleteSlug: string
  athletePhotoUrl?: string | null
  totalMetres: number
  totalSeconds: number
  runCount: number
  flags?: readonly WatchFlag[]
  checkIn?: AthleteCheckIn | null
  hasReview?: boolean
  state?: CoachingLinkState
  requestedAt?: Instant | string
}

export type CoachRosterView = {
  coach?: { id: number; name: string; slug?: string }
  pendingRequests: readonly CoachRosterItem[]
  athletes: readonly CoachRosterItem[]
}

export type AthleteWeekView = {
  athlete: {
    id?: number
    slug: string
    name: string
    photoUrl?: string | null
  }
  weekStart: string
  runs: readonly RunView[]
  checkIn: AthleteCheckIn | null
  summary: WeeklySummary
  review: CoachReviewView | null
}

export type PeriodTotals = Period & { totals: Totals }

/** What a member searching to claim a profile may learn of it: nothing beyond who it is and where. */
export type ClaimableAthlete = { id: Id<'athletes'>; name: string; state: Subdivision }

/**
 * A reviewed change as its member sees it. `value` is the proposed text, or the address of the proposed photo. Only
 * changes still waiting, and refusals not yet superseded, are listed; an approved change is the live value.
 */
export type ChangeView = { field: ReviewedField; value: string; submittedAt: Instant } & ({ state: 'submitted' } | { state: 'rejected'; reason: string })

export type ProfileModeration = { state: 'submitted' } | { state: 'approved' } | { state: 'rejected'; reason: string }

/** The member's own profile, private fields included. `publicPath` is set while anyone can open the profile. */
export type OwnProfile = {
  id: Id<'athletes'>
  slug: Slug
  moderation: ProfileModeration
  values: Omit<ProfileValues, 'photo'> & { photoUrl: string | null }
  visibility: AthleteVisibility
  publicPath: string | null
  changes: readonly ChangeView[]
}

/**
 * Where the member stands with their athlete profile. `none` carries the reason for the latest refused claim, so the
 * member learns why before trying again; a profile they started that staff refused is a `profile` with its reason.
 */
export type MyAthlete =
  | { kind: 'none'; rejectedClaim: { athleteName: string; reason: string } | null }
  | { kind: 'claim_pending'; athlete: ClaimableAthlete; note: string }
  | { kind: 'profile'; profile: OwnProfile }

/** `homeCity` is the slug the member chose for races near them, or null until they choose one. */
export type Dashboard = OwnerOnly<{
  member: { email: Email; homeCity: CitySlug | null }
  today: string
  week: PeriodTotals
  month: PeriodTotals
  athlete: MyAthlete
}>

export type StravaConnectionState = 'connected' | 'waitlisted' | 'disconnected'

/**
 * `shareWithCoach` is the athlete's own consent for their coach to see their Strava runs and training load; it is
 * honoured only while `coachViewEnabled`, the club's switch. `totals` are the member's own Strava runs, for them only.
 */
export type StravaStatusView = {
  enabled: boolean
  status: StravaConnectionState
  athleteId: number | null
  lastSyncedAt: string | null
  connectedCount: number
  cap: number
  isAtCap: boolean
  waitlistPosition: number | null
  coachViewEnabled: boolean
  shareWithCoach: boolean
  totals: { last28Days: Totals; yearToDate: Totals } | null
}

/** A week of training load, Monday first. */
export type TrainingWeek = { first: LocalDate; tss: number; runs: number }

/**
 * Heart-rate training load from the member's runs with heart rate, which today means Strava runs. `needs` says which
 * number is missing before anything can be worked out.
 */
export type TrainingLoad =
  | { kind: 'needs'; missing: 'resting' | 'max' }
  | {
      kind: 'ready'
      profile: HeartRateProfile
      today: LoadDay
      weeks: readonly TrainingWeek[]
      scored: number
      unscored: number
      firstRun: LocalDate | null
    }

export type TrainingLoadView = { settings: HeartRateSettings; recordedMax: Bpm | null; load: TrainingLoad }

/** What a coach sees: nothing unless the club's switch is on and the athlete shares their Strava data. */
export type AthleteTrainingLoadView = { shared: false } | { shared: true; load: TrainingLoad }

const yesOrNo = (raw: unknown) => raw === true || ['on', 'true', 'yes'].includes(firstOf(raw))
const parseStravaCoachSharing = (raw: RawInput): Result<{ share: boolean }, FieldErrors> => ok({ share: yesOrNo(raw.share) })

export type StravaSyncResultView = {
  synced: number
  lastSyncedAt: string
}

export type StravaDisconnectView = {
  disconnected: true
}

export type StravaWaitlistView = {
  waitlisted: true
  position: number
}

/** A member's own review as they see it: waiting, refused with the reason, or live. */
export type MyReview = {
  id: Id<'reviews'>
  subject: { kind: ReviewSubjectKind; id: number; name: string; path: string }
  rating: Rating
  title: string
  body: string
  kmRun: number | null
  yearRun: number | null
  moderation: ProfileModeration
  submittedAt: Instant
}

export type MyQuestion = { id: Id<'questions'>; race: { id: number; name: string; path: string }; text: string; answer: string | null; moderation: ProfileModeration; askedAt: Instant }

/** An approved question a coach may answer. `answeredByYou` is false for an answer from staff or another coach, which the coach cannot change. */
export type CoachQuestion = { id: Id<'questions'>; race: { name: string; path: string }; text: string; answer: string | null; answeredByYou: boolean; askedAt: Instant }

/** A like on a news item, with the public count after it. */
export type NewsLikeView = { news: Id<'news'>; liked: boolean; count: number }

/** A member's own comment on a news item as they see it: waiting, refused with the reason, or live. */
export type MyNewsComment = { id: Id<'newsComments'>; news: { id: number; path: string }; text: string; moderation: ProfileModeration; submittedAt: Instant }

/** What the signed-in member has done on one news item: their like and their own comments, newest first. */
export type MyNewsActivity = { liked: boolean; comments: readonly MyNewsComment[] }

const writeReviewInput = (raw: RawInput) => parseWriteReview(raw, todayIn(CLUB_TIME_ZONE))

type ReviewFields = {
  subjectKind: ReviewSubjectKind
  subjectId: string | number
  review?: string | number
  rating: string | number
  title: string
  body: string
  kmRun?: string | number
  yearRun?: string | number
}

/** One signed-in device. `current` marks the session making the request, which the page shows without a sign-out button. */
export type SessionView = { id: string; label: string; current: boolean; createdAt: Instant; lastSeenAt: Instant }

/** `after` is a cursor from the previous page; absent or empty starts from the newest run, and anything else is refused. */
const parseListRuns = (raw: RawInput): Result<{ after: RunCursor | null }, FieldErrors> => {
  if (typeof raw.after !== 'string' || raw.after === '') return ok({ after: null })
  const cursor = parseRunCursor(raw.after)
  return cursor.ok ? ok({ after: cursor.value }) : err({ after: 'That page link is not valid. Start again from the newest runs.' })
}

const logRunInput = (raw: RawInput) => parseManualEntry(raw, todayIn(CLUB_TIME_ZONE))

type ManualRunFields = { ref?: string; date?: string; distanceKm: string; duration: string; note?: string }

type Year = string | number | null
type ProfileFields = { name?: string; bio?: string; city?: string | null; state?: string; runningSince?: Year; birthYear?: Year }
type VisibilityFields = Partial<Record<keyof AthleteVisibility, 'public' | 'hidden'>>

const profileEditInput = (raw: RawInput) => parseProfileEdit(raw, todayIn(CLUB_TIME_ZONE))
const newProfileInput = (raw: RawInput) => parseNewProfile(raw, todayIn(CLUB_TIME_ZONE))

export const parseRequestCoach = (raw: RawInput): Result<{ coachId: CoachId }, FieldErrors> => {
  const idText = typeof raw.coachId === 'number' ? String(raw.coachId) : firstOf(raw.coachId)
  return /^[1-9]\d{0,9}$/.test(idText)
    ? ok({ coachId: Number(idText) as CoachId })
    : err({ coachId: 'Select a valid coach.' })
}

export const parseWeekStartQuery = (raw: RawInput): Result<{ weekStart: LocalDate | null }, FieldErrors> => {
  const value = firstOf(raw.weekStart)
  if (value === '') return ok({ weekStart: null })
  const parsed = parseLocalDate(value)
  return parsed.ok ? ok({ weekStart: parsed.value }) : err({ weekStart: 'Enter the week start date as YYYY-MM-DD.' })
}

export const parseDecideCoachingRequest = (raw: RawInput): Result<{ linkId: string; decision: CoachingDecision }, FieldErrors> => {
  const linkId = firstOf(raw.linkId).trim()
  const decision = firstOf(raw.decision).trim()
  const linkValid = isUuid(linkId)
  const decisionValid = decision === 'accept' || decision === 'reject'
  if (!linkValid && !decisionValid) {
    return err({ linkId: 'The link id is not valid.', decision: 'Decision must be accept or reject.' })
  }
  if (!linkValid) return err({ linkId: 'The link id is not valid.' })
  if (!decisionValid) return err({ decision: 'Decision must be accept or reject.' })
  return ok({ linkId, decision: decision as CoachingDecision })
}

export const parseAthleteWeekQuery = (raw: RawInput): Result<{ athleteSlug: Slug; weekStart: LocalDate | null }, FieldErrors> => {
  const slugText = firstOf(raw.athleteSlug).trim()
  const slugResult = parseSlug(slugText)
  const weekStartText = firstOf(raw.weekStart).trim()
  const weekStartResult = weekStartText === '' ? ok(null) : parseLocalDate(weekStartText)

  const errors: Record<string, string> = {}
  if (!slugResult.ok) errors.athleteSlug = 'Enter a valid athlete slug.'
  if (!weekStartResult.ok) errors.weekStart = 'Enter the week start date as YYYY-MM-DD.'

  if (Object.keys(errors).length > 0) return err(errors)
  return ok({
    athleteSlug: (slugResult as { ok: true; value: Slug }).value,
    weekStart: (weekStartResult as { ok: true; value: LocalDate | null }).value,
  })
}

export const parseAthleteRunQuery = (raw: RawInput): Result<{ athleteSlug: Slug } & ActivityKey, FieldErrors> => {
  const slug = parseSlug(firstOf(raw.athleteSlug).trim())
  const key = parseRunKey(raw)
  if (!slug.ok) return err({ athleteSlug: 'Enter a valid athlete slug.', ...(key.ok ? {} : key.error) })
  return key.ok ? ok({ athleteSlug: slug.value, ...key.value }) : key
}

export const parseSaveWeekReview = (raw: RawInput): Result<{ athleteSlug: Slug; weekStart: LocalDate } & WeekReviewInput, FieldErrors> => {
  const slugText = firstOf(raw.athleteSlug).trim()
  const slugResult = parseSlug(slugText)
  const weekStartText = firstOf(raw.weekStart).trim()
  const weekStartResult = parseLocalDate(weekStartText)
  const reviewResult = parseWeekReview(raw)

  const errors: Record<string, string> = {}
  if (!slugResult.ok) errors.athleteSlug = 'Enter a valid athlete slug.'
  if (!weekStartResult.ok) errors.weekStart = 'Enter the week start date as YYYY-MM-DD.'
  if (!reviewResult.ok) Object.assign(errors, reviewResult.error)

  if (Object.keys(errors).length > 0) return err(errors)
  return ok({
    athleteSlug: (slugResult as { ok: true; value: Slug }).value,
    weekStart: (weekStartResult as { ok: true; value: LocalDate }).value,
    watch: (reviewResult as { ok: true; value: WeekReviewInput }).value.watch,
    recommendations: (reviewResult as { ok: true; value: WeekReviewInput }).value.recommendations,
    note: (reviewResult as { ok: true; value: WeekReviewInput }).value.note,
  })
}

/** The member's own intake. Every save asks for consent again, so `consentedAt` is the latest save's. */
export type IntakeView = { answers: IntakeAnswers; shareWithCoach: boolean; consentedAt: Instant; updatedAt: Instant }

/**
 * What a coach learns of an athlete's intake, with the member's home city as the intake's location question. Unshared
 * and absent look the same, so a coach cannot tell one from the other.
 */
export type AthleteIntakeView = { shared: false } | { shared: true; answers: IntakeAnswers; homeCity: CitySlug | null; updatedAt: Instant }

type IntakeFields = { answers: Readonly<Record<string, string | number | readonly string[] | null>>; consent: string | boolean; shareWithCoach?: string | boolean }

const intakeInput = (raw: RawInput) => parseIntakeSubmission(raw, todayIn(CLUB_TIME_ZONE))

export const parseAthleteSlugQuery = (raw: RawInput): Result<{ athleteSlug: Slug }, FieldErrors> => {
  const slug = parseSlug(firstOf(raw.athleteSlug))
  return slug.ok ? ok({ athleteSlug: slug.value }) : err({ athleteSlug: 'Enter a valid athlete slug.' })
}

/**
 * The one list of everything a member can do. The server implements every entry (a total map), the web dashboard
 * calls entries in-process through `run`, the HTTP adapter serves every entry under `/api/v1`, and `createClient` is
 * derived from it. A dashboard feature therefore cannot exist without its API.
 */
export const OPERATIONS = {
  signInStart: op({
    method: 'POST',
    path: '/auth/code',
    access: 'anyone',
    parse: parseSignInStart,
    fields: phantom<{ email: string; over18: string | boolean }>(),
    output: phantom<{ sent: true }>(),
  }),
  signInVerify: op({
    method: 'POST',
    path: '/auth/verify',
    access: 'anyone',
    parse: parseSignInVerify,
    fields: phantom<{ email: string; code: string; device?: string }>(),
    output: phantom<IssuedSession>(),
  }),
  signOut: op({ method: 'POST', path: '/auth/sign-out', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<{ signedOut: true }>() }),
  listSessions: op({ method: 'GET', path: '/me/sessions', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<{ items: readonly SessionView[] }>>() }),
  revokeSession: op({ method: 'POST', path: '/me/sessions/revoke', access: 'member', parse: parseRevokeSession, fields: phantom<{ session: string }>(), output: phantom<OwnerOnly<{ revoked: true }>>() }),
  dashboard: op({ method: 'GET', path: '/me/dashboard', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<Dashboard>() }),
  setHomeCity: op({
    method: 'POST',
    path: '/me/home-city',
    access: 'member',
    parse: parseHomeCity,
    fields: phantom<{ city: string }>(),
    output: phantom<OwnerOnly<{ homeCity: CitySlug | null }>>(),
  }),
  logRun: op({ method: 'POST', path: '/me/runs', access: 'member', parse: logRunInput, fields: phantom<ManualRunFields>(), output: phantom<OwnerOnly<RunView>>() }),
  listRuns: op({ method: 'GET', path: '/me/runs', access: 'member', parse: parseListRuns, fields: phantom<{ after?: string }>(), output: phantom<OwnerOnly<Page<RunView>>>() }),
  runDetail: op({
    method: 'GET',
    path: '/me/runs/detail',
    access: 'member',
    parse: parseRunKey,
    fields: phantom<{ source: string; ref: string }>(),
    output: phantom<OwnerOnly<RunDetailView>>(),
  }),
  myAthlete: op({ method: 'GET', path: '/me/athlete', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<MyAthlete>>() }),
  searchAthletes: op({
    method: 'GET',
    path: '/me/athlete/search',
    access: 'member',
    parse: parseAthleteSearch,
    fields: phantom<{ q: string }>(),
    output: phantom<{ items: readonly ClaimableAthlete[] }>(),
  }),
  claimAthlete: op({ method: 'POST', path: '/me/athlete/claim', access: 'member', parse: parseClaim, fields: phantom<{ athlete: string | number; note: string }>(), output: phantom<OwnerOnly<MyAthlete>>() }),
  startAthlete: op({ method: 'POST', path: '/me/athlete/start', access: 'member', parse: newProfileInput, fields: phantom<ProfileFields & { name: string; state: string }>(), output: phantom<OwnerOnly<MyAthlete>>() }),
  updateProfile: op({ method: 'POST', path: '/me/athlete/profile', access: 'member', parse: profileEditInput, fields: phantom<ProfileFields>(), output: phantom<OwnerOnly<MyAthlete>>() }),
  setPhoto: op({
    method: 'POST',
    path: '/me/athlete/photo',
    body: 'multipart',
    access: 'member',
    parse: parsePhoto,
    fields: phantom<{ photo: Blob | 'none' }>(),
    output: phantom<OwnerOnly<MyAthlete>>(),
  }),
  setVisibility: op({ method: 'POST', path: '/me/athlete/visibility', access: 'member', parse: parseVisibilityEdit, fields: phantom<VisibilityFields>(), output: phantom<OwnerOnly<MyAthlete>>() }),
  myCoaching: op({
    method: 'GET',
    path: '/me/coaching',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<MyCoachingView>>(),
  }),
  requestCoach: op({
    method: 'POST',
    path: '/me/coaching/request',
    access: 'member',
    parse: parseRequestCoach,
    fields: phantom<{ coachId: number | string }>(),
    output: phantom<OwnerOnly<{ requested: true }>>(),
  }),
  endCoaching: op({
    method: 'POST',
    path: '/me/coaching/end',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<{ ended: true }>>(),
  }),
  submitCheckIn: op({
    method: 'POST',
    path: '/me/check-in',
    access: 'member',
    parse: parseCheckIn,
    fields: phantom<{ feeling: string; niggles?: string; note?: string }>(),
    output: phantom<OwnerOnly<AthleteCheckIn>>(),
  }),
  myWeekReview: op({
    method: 'GET',
    path: '/me/week-review',
    access: 'member',
    parse: parseWeekStartQuery,
    fields: phantom<{ weekStart?: string }>(),
    output: phantom<CoachReviewView | null>(),
  }),
  myIntake: op({ method: 'GET', path: '/me/intake', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<IntakeView | null>>() }),
  saveIntake: op({ method: 'POST', path: '/me/intake', access: 'member', parse: intakeInput, fields: phantom<IntakeFields>(), output: phantom<OwnerOnly<IntakeView>>() }),
  clearIntake: op({ method: 'POST', path: '/me/intake/clear', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<{ cleared: true }>>() }),
  roster: op({
    method: 'GET',
    path: '/coach/roster',
    access: 'coach',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<CoachRosterView>(),
  }),
  decideCoachingRequest: op({
    method: 'POST',
    path: '/coach/requests/decide',
    access: 'coach',
    parse: parseDecideCoachingRequest,
    fields: phantom<{ linkId: string; decision: 'accept' | 'reject' }>(),
    output: phantom<{ decided: true }>(),
  }),
  athleteWeek: op({
    method: 'GET',
    path: '/coach/athletes/week',
    access: 'coach',
    parse: parseAthleteWeekQuery,
    fields: phantom<{ athleteSlug: string; weekStart?: string }>(),
    output: phantom<AthleteWeekView>(),
  }),
  athleteRunDetail: op({
    method: 'GET',
    path: '/coach/athletes/run',
    access: 'coach',
    parse: parseAthleteRunQuery,
    fields: phantom<{ athleteSlug: string; source: string; ref: string }>(),
    output: phantom<RunDetailView>(),
  }),
  athleteIntake: op({
    method: 'GET',
    path: '/coach/athletes/intake',
    access: 'coach',
    parse: parseAthleteSlugQuery,
    fields: phantom<{ athleteSlug: string }>(),
    output: phantom<AthleteIntakeView>(),
  }),
  saveWeekReview: op({
    method: 'POST',
    path: '/coach/athletes/review',
    access: 'coach',
    parse: parseSaveWeekReview,
    fields: phantom<{
      athleteSlug: string
      weekStart: string
      watch?: string | readonly string[]
      recommendations?: string | readonly string[]
      note?: string
    }>(),
    output: phantom<CoachReviewView>(),
  }),
  stravaStatus: op({
    method: 'GET',
    path: '/me/strava',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<StravaStatusView>>(),
  }),
  syncStrava: op({
    method: 'POST',
    path: '/me/strava/sync',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<StravaSyncResultView>>(),
  }),
  disconnectStrava: op({
    method: 'POST',
    path: '/me/strava/disconnect',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<StravaDisconnectView>>(),
  }),
  joinStravaWaitlist: op({
    method: 'POST',
    path: '/me/strava/waitlist',
    access: 'member',
    parse: noInput,
    fields: phantom<Record<string, never>>(),
    output: phantom<OwnerOnly<StravaWaitlistView>>(),
  }),
  setStravaCoachSharing: op({
    method: 'POST',
    path: '/me/strava/coach-sharing',
    access: 'member',
    parse: parseStravaCoachSharing,
    fields: phantom<{ share?: string | boolean }>(),
    output: phantom<OwnerOnly<{ shareWithCoach: boolean }>>(),
  }),
  trainingLoad: op({ method: 'GET', path: '/me/training-load', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<TrainingLoadView>>() }),
  saveHeartRate: op({
    method: 'POST',
    path: '/me/heart-rate',
    access: 'member',
    parse: parseHeartRateSettings,
    fields: phantom<{ resting?: string | number; max?: string | number; threshold?: string | number }>(),
    output: phantom<OwnerOnly<HeartRateSettings>>(),
  }),
  athleteTrainingLoad: op({
    method: 'GET',
    path: '/coach/athletes/training-load',
    access: 'coach',
    parse: parseAthleteSlugQuery,
    fields: phantom<{ athleteSlug: string }>(),
    output: phantom<AthleteTrainingLoadView>(),
  }),
  writeReview: op({ method: 'POST', path: '/me/reviews', access: 'member', parse: writeReviewInput, fields: phantom<ReviewFields>(), output: phantom<OwnerOnly<MyReview>>() }),
  myReviews: op({ method: 'GET', path: '/me/reviews', access: 'member', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<OwnerOnly<{ items: readonly MyReview[] }>>() }),
  deleteReview: op({ method: 'POST', path: '/me/reviews/delete', access: 'member', parse: parseReviewRef, fields: phantom<{ review: string | number }>(), output: phantom<OwnerOnly<{ deleted: true }>>() }),
  askQuestion: op({ method: 'POST', path: '/me/questions', access: 'member', parse: parseAskQuestion, fields: phantom<{ race: string | number; text: string }>(), output: phantom<OwnerOnly<MyQuestion>>() }),
  coachQuestions: op({ method: 'GET', path: '/coach/questions', access: 'coach', parse: noInput, fields: phantom<Record<string, never>>(), output: phantom<{ items: readonly CoachQuestion[] }>() }),
  answerQuestion: op({
    method: 'POST',
    path: '/coach/questions/answer',
    access: 'coach',
    parse: parseAnswerQuestion,
    fields: phantom<{ question: string | number; answer: string }>(),
    output: phantom<CoachQuestion>(),
  }),
  likeNews: op({ method: 'POST', path: '/me/news/likes', access: 'member', parse: parseNewsLike, fields: phantom<{ news: string | number; liked: string | boolean }>(), output: phantom<OwnerOnly<NewsLikeView>>() }),
  commentOnNews: op({ method: 'POST', path: '/me/news/comments', access: 'member', parse: parseNewsComment, fields: phantom<{ news: string | number; text: string }>(), output: phantom<OwnerOnly<MyNewsComment>>() }),
  myNewsActivity: op({ method: 'GET', path: '/me/news', access: 'member', parse: parseNewsRef, fields: phantom<{ news: string | number }>(), output: phantom<OwnerOnly<MyNewsActivity>>() }),
} as const

export type Operations = typeof OPERATIONS
export type OperationName = keyof Operations
export type AccessOf<K extends OperationName> = Operations[K]['access']
export type FieldsOf<K extends OperationName> = Parameters<Operations[K]['fields']>[0]
export type InputOf<K extends OperationName> = Operations[K]['parse'] extends (raw: RawInput) => Result<infer I, FieldErrors> ? I : never
export type OutputOf<K extends OperationName> = Parameters<Operations[K]['output']>[0]

export const OPERATION_NAMES = Object.keys(OPERATIONS) as readonly OperationName[]

/** The operation an HTTP method and path name, or null. The adapter and the client agree through this one function. */
export const operationFor = (method: string, path: string): OperationName | null =>
  OPERATION_NAMES.find((name) => OPERATIONS[name].method === method && OPERATIONS[name].path === path) ?? null

/** Minimal fetch shape, so the package needs no DOM lib. */
export type FetchLike = (url: string, init: { method: Method; headers: Record<string, string>; body?: string | MultipartBody }) => Promise<{ status: number; json(): Promise<unknown> }>

export type Client = { readonly [K in OperationName]: (fields: FieldsOf<K>) => Promise<Envelope<OutputOf<K>>> }

const queryOf = (fields: RawInput) => {
  const pairs = Object.entries(fields).filter((pair): pair is [string, string] => typeof pair[1] === 'string' && pair[1] !== '')
  return pairs.length === 0 ? '' : `?${pairs.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`).join('&')}`
}

// fetch writes the multipart content type itself, with the boundary it chose.
const multipartOf = (fields: Record<string, string | Blob>) => {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  return body
}

const isEnvelope = (body: unknown): body is Envelope<unknown> => typeof body === 'object' && body !== null && 'ok' in body

/**
 * A client derived from OPERATIONS. Responses are typed, not re-parsed: the app and server ship from one repo against
 * one versioned path, and only the envelope is checked. A reply that is not an envelope becomes `unavailable`.
 */
export const createClient = (options: { baseUrl: string; token: () => Promise<SessionToken | null>; fetch: FetchLike }): Client => {
  const call = async <K extends OperationName>(name: K, fields: FieldsOf<K>): Promise<Envelope<OutputOf<K>>> => {
    const spec = OPERATIONS[name]
    const token = await options.token()
    const headers: Record<string, string> = { accept: 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }
    const url = `${options.baseUrl}${API_BASE}${spec.path}${spec.method === 'GET' ? queryOf(fields) : ''}`
    const init =
      spec.method === 'GET'
        ? { method: spec.method, headers }
        : 'body' in spec && spec.body === 'multipart'
          ? { method: spec.method, headers, body: multipartOf(fields as Record<string, string | Blob>) }
          : { method: spec.method, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(fields) }
    const response = await options.fetch(url, init)
    const body: unknown = await response.json().catch(() => null)
    if (isEnvelope(body)) return body as Envelope<OutputOf<K>>
    return { ok: false, error: { code: 'unavailable', message: `The server answered ${response.status} without a result.` } }
  }
  return Object.fromEntries(OPERATION_NAMES.map((name) => [name, (fields: FieldsOf<typeof name>) => call(name, fields)])) as Client
}
