import { collect, firstOf, optional, textBetween, type FieldErrors, type FieldResult } from './form-fields'
import type { RawInput } from './members'
import { err, ok, type Id, type LocalDate, type Result } from './primitives'

export const SHOE_CATEGORIES = [
  { key: 'road-daily', label: 'Road, daily' },
  { key: 'road-tempo', label: 'Road, tempo' },
  { key: 'racing', label: 'Racing' },
  { key: 'trail', label: 'Trail' },
] as const
export type ShoeCategory = (typeof SHOE_CATEGORIES)[number]['key']

export const parseShoeCategory = (raw: unknown): ShoeCategory | null => SHOE_CATEGORIES.find(({ key }) => key === firstOf(raw))?.key ?? null

export const SHOE_SUPPORT = [
  { key: 'neutral', label: 'Neutral' },
  { key: 'stability', label: 'Stability' },
] as const
export type ShoeSupport = (typeof SHOE_SUPPORT)[number]['key']

export const parseShoeSupport = (raw: unknown): ShoeSupport | null => SHOE_SUPPORT.find(({ key }) => key === firstOf(raw))?.key ?? null

export const SHOE_PLATES = [
  { key: 'none', label: 'No plate' },
  { key: 'nylon-plastic', label: 'Nylon or plastic plate' },
  { key: 'carbon', label: 'Carbon plate' },
] as const
export type ShoePlate = (typeof SHOE_PLATES)[number]['key']

/** Weight is for a men's US 9; stack heights and drop are in millimetres. Anything unknown is null. */
export type ShoeSpecs = {
  currentVersion: string | null
  support: ShoeSupport | null
  weightGrams: number | null
  dropMm: number | null
  heelStackMm: number | null
  forefootStackMm: number | null
  plate: ShoePlate | null
}

export type ShoeSpecRow = { label: string; value: string }

const decimal = (value: number) => String(Math.round(value * 10) / 10)
const mm = (value: number) => `${decimal(value)} mm`
const labelIn = <K extends string>(list: readonly { key: K; label: string }[], key: K) => list.find((item) => item.key === key)?.label ?? key

const stackOf = (heel: number | null, forefoot: number | null) =>
  [heel === null ? null : `${mm(heel)} heel`, forefoot === null ? null : `${mm(forefoot)} forefoot`].filter((part) => part !== null).join(', ')

/** The spec rows a shoe has values for, in reading order; an unknown value leaves its row out. */
export const shoeSpecRows = (specs: ShoeSpecs): ShoeSpecRow[] => {
  const rows: (ShoeSpecRow | null)[] = [
    specs.currentVersion ? { label: 'Current version', value: specs.currentVersion } : null,
    specs.support ? { label: 'Support', value: labelIn(SHOE_SUPPORT, specs.support) } : null,
    specs.weightGrams === null ? null : { label: 'Weight', value: `${decimal(specs.weightGrams)} g (men's US 9)` },
    specs.dropMm === null ? null : { label: 'Heel-to-toe drop', value: mm(specs.dropMm) },
    specs.heelStackMm === null && specs.forefootStackMm === null ? null : { label: 'Stack height', value: stackOf(specs.heelStackMm, specs.forefootStackMm) },
    specs.plate ? { label: 'Plate', value: labelIn(SHOE_PLATES, specs.plate) } : null,
  ]
  return rows.filter((row) => row !== null)
}

/** The short line under a shoe in a list: support, weight and drop, whichever are known. */
export const shoeSummary = (specs: Pick<ShoeSpecs, 'support' | 'weightGrams' | 'dropMm'>): string[] =>
  [
    specs.support ? labelIn(SHOE_SUPPORT, specs.support) : null,
    specs.weightGrams === null ? null : `${decimal(specs.weightGrams)} g`,
    specs.dropMm === null ? null : `${mm(specs.dropMm)} drop`,
  ].filter((part) => part !== null)

/** What a review is about. The collection stores it as a polymorphic relationship, so exactly one subject is set. */
export type ReviewSubject = { kind: 'shoes'; id: Id<'shoes'> } | { kind: 'races'; id: Id<'races'> }
export type ReviewSubjectKind = ReviewSubject['kind']

/**
 * One text key per subject, stored beside the relationship so a partial unique index can hold "one review per member
 * per subject": the relationship itself lives in a separate table that an index on `reviews` cannot see.
 */
export const subjectKeyOf = (subject: ReviewSubject): string => `${subject.kind}:${subject.id}`

export type Rating = 1 | 2 | 3 | 4 | 5

export const REVIEW_TITLE_MAX = 120
export const REVIEW_BODY_MAX = 2000
export const QUESTION_MAX = 500
export const ANSWER_MAX = 2000
/** Reviews and questions one member may send in an hour: enough for anyone writing honestly, too few to flood the queue. */
export const REVIEWS_PER_HOUR = 10
export const QUESTIONS_PER_HOUR = 10

const MAX_KM_IN_A_SHOE = 5000
const FIRST_RACE_YEAR = 1950

/** Shoe reviews may say how far the runner has gone in them; race reviews which year they ran it. */
export type ReviewDraft = { rating: Rating; title: string; body: string } & (
  | { subject: { kind: 'shoes'; id: Id<'shoes'> }; kmRun: number | null }
  | { subject: { kind: 'races'; id: Id<'races'> }; yearRun: number | null }
)

/** `review` names the member's own review to change; null writes a new one. */
export type WriteReview = { review: Id<'reviews'> | null; draft: ReviewDraft }

const textOf = (raw: unknown): string => (typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : firstOf(raw))

const idOf = <E extends string>(raw: unknown, message: string): FieldResult<Id<E>> => {
  const text = textOf(raw)
  return /^[1-9]\d{0,9}$/.test(text) ? ok(Number(text) as Id<E>) : err(message)
}

const ratingOf = (raw: unknown): FieldResult<Rating> => {
  const text = textOf(raw)
  return /^[1-5]$/.test(text) ? ok(Number(text) as Rating) : err('Choose a rating from 1 to 5.')
}

const wholeBetween = (raw: string, low: number, high: number, message: string): FieldResult<number> =>
  /^\d{1,5}$/.test(raw) && Number(raw) >= low && Number(raw) <= high ? ok(Number(raw)) : err(message)

/** Line breaks are kept, since a review is read as paragraphs; runs of spaces within a line are not. */
const plainText = (raw: unknown) =>
  firstOf(raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')

export const parseWriteReview = (raw: RawInput, today: LocalDate): Result<WriteReview, FieldErrors> => {
  const kind = firstOf(raw.subjectKind)
  if (kind !== 'shoes' && kind !== 'races') return err({ subjectKind: 'Choose a shoe or a race to review.' })
  const reviewText = textOf(raw.review)
  const common = collect({
    review: reviewText === '' ? ok(null) : idOf<'reviews'>(reviewText, 'That review link is not valid.'),
    rating: ratingOf(raw.rating),
    title: textBetween(firstOf(raw.title).replace(/\s+/g, ' '), 1, REVIEW_TITLE_MAX, 'a title'),
    body: textBetween(plainText(raw.body), 1, REVIEW_BODY_MAX, 'your review'),
  })
  const year = Number(today.slice(0, 4))
  const extra =
    kind === 'shoes'
      ? collect({
          subjectId: idOf<'shoes'>(raw.subjectId, 'Choose a shoe to review.'),
          kmRun: optional(textOf(raw.kmRun), (text) => wholeBetween(text, 0, MAX_KM_IN_A_SHOE, `Enter whole kilometres from 0 to ${MAX_KM_IN_A_SHOE}.`)),
        })
      : collect({
          subjectId: idOf<'races'>(raw.subjectId, 'Choose a race to review.'),
          yearRun: optional(textOf(raw.yearRun), (text) => wholeBetween(text, FIRST_RACE_YEAR, year, `Enter a year from ${FIRST_RACE_YEAR} to ${year}.`)),
        })
  if (!common.ok || !extra.ok) return err({ ...(common.ok ? {} : common.error), ...(extra.ok ? {} : extra.error) })
  const { review, ...text } = common.value
  const draft: ReviewDraft =
    'kmRun' in extra.value
      ? { ...text, subject: { kind: 'shoes', id: extra.value.subjectId as Id<'shoes'> }, kmRun: extra.value.kmRun }
      : { ...text, subject: { kind: 'races', id: extra.value.subjectId as Id<'races'> }, yearRun: extra.value.yearRun }
  return ok({ review, draft })
}

export const parseReviewRef = (raw: RawInput): Result<{ review: Id<'reviews'> }, FieldErrors> => collect({ review: idOf<'reviews'>(raw.review, 'That review link is not valid.') })

export type QuestionDraft = { race: Id<'races'>; text: string }

export const parseAskQuestion = (raw: RawInput): Result<QuestionDraft, FieldErrors> =>
  collect({
    race: idOf<'races'>(raw.race, 'Choose a race to ask about.'),
    text: textBetween(plainText(raw.text), 1, QUESTION_MAX, 'your question'),
  })

export type AnswerDraft = { question: Id<'questions'>; answer: string }

export const parseAnswerQuestion = (raw: RawInput): Result<AnswerDraft, FieldErrors> =>
  collect({
    question: idOf<'questions'>(raw.question, 'That question link is not valid.'),
    answer: textBetween(plainText(raw.answer), 1, ANSWER_MAX, 'an answer'),
  })
