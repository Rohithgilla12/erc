import { collect, firstOf, valuesOf, type FieldErrors, type FieldResult } from './form-fields'
import { MIN_MEMBER_AGE, type RawInput } from './members'
import { err, ok, type LocalDate, type Result, type Seconds } from './primitives'

/** `exclusive` answers a checklist on its own, such as "None of these". A `retired` option is no longer offered, but a stored answer keeps reading as it. */
type Option = { readonly value: string; readonly label: string; readonly exclusive?: true; readonly retired?: true }

/** Where a question sits on the form and in the coach view. */
export const INTAKE_SECTIONS = ['running', 'lifestyle', 'health'] as const
export type IntakeSection = (typeof INTAKE_SECTIONS)[number]

type QuestionBase = {
  readonly key: string
  readonly label: string
  readonly required: boolean
  readonly section: IntakeSection
  readonly help?: string
  /**
   * Asked since the December 2026 update. An intake saved before then has no answer to it, which reads as null until
   * the member updates their answers, so a required question added later never strands an earlier intake.
   */
  readonly addedLater?: true
}

export type IntakeQuestion = QuestionBase &
  (
    | { readonly kind: 'choice'; readonly options: readonly Option[] }
    | { readonly kind: 'multi'; readonly options: readonly Option[] }
    | { readonly kind: 'number'; readonly integer: boolean; readonly unit?: string; readonly range: (today: LocalDate) => readonly [number, number] }
    | { readonly kind: 'time'; readonly range: readonly [Seconds, Seconds] }
    | { readonly kind: 'text'; readonly maxLength: number; readonly multiline: boolean }
  )

export type IntakeKind = IntakeQuestion['kind']

const minutes = (m: number) => (m * 60) as Seconds

const RATHER_NOT_SAY = { value: 'undisclosed', label: 'I would rather not say' } as const

/**
 * Every intake question, in the order the form asks them. The form, the parser, and the coach view all walk this
 * list, so a new question is one entry here, marked `addedLater` so intakes saved before it still read. Renaming or
 * removing a key strands the answers stored under it unless `upgradeStored` maps them.
 */
export const INTAKE_QUESTIONS = [
  {
    key: 'birthYear',
    label: 'Year of birth',
    kind: 'number',
    integer: true,
    required: true,
    section: 'running',
    range: (today: LocalDate) => [1920, Number(today.slice(0, 4)) - MIN_MEMBER_AGE] as const,
  },
  {
    key: 'goal',
    label: 'Main goal',
    kind: 'choice',
    required: true,
    section: 'running',
    options: [
      { value: 'start', label: 'Start running regularly' },
      { value: 'first_race', label: 'Finish my first race' },
      { value: 'faster', label: 'Run faster' },
      { value: 'longer', label: 'Run further' },
      { value: 'health', label: 'Health and fitness' },
    ],
  },
  { key: 'goalDetail', label: 'Your goal in your own words', kind: 'text', maxLength: 280, multiline: true, required: false, section: 'running', help: 'A race, a time, or a habit you want.' },
  { key: 'weeklyKm', label: 'Weekly running volume', kind: 'number', integer: false, unit: 'km', required: true, section: 'running', range: () => [0, 300] as const, help: 'A typical week lately. Enter 0 if you are not running yet.' },
  { key: 'recent5k', label: 'Recent 5K time', kind: 'time', range: [minutes(12), minutes(120)], required: false, section: 'running', help: 'Minutes and seconds, such as 28:45. Leave empty if you have not run one.' },
  { key: 'recent10k', label: 'Recent 10K time', kind: 'time', range: [minutes(25), minutes(240)], required: false, section: 'running', help: 'Such as 58:30 or 1:04:10.' },
  { key: 'eventsLastYear', label: 'Events run in the last year', kind: 'text', maxLength: 500, multiline: true, required: false, section: 'running', help: 'Race names and distances, one per line.' },
  { key: 'sleepHours', label: 'Typical sleep a night', kind: 'number', integer: false, unit: 'hours', required: true, section: 'lifestyle', range: () => [2, 14] as const },
  {
    key: 'sleepQuality',
    label: 'Sleep quality',
    kind: 'choice',
    required: true,
    section: 'lifestyle',
    options: [
      { value: 'good', label: 'Good, I wake rested' },
      { value: 'fair', label: 'Fair' },
      { value: 'poor', label: 'Poor, often tired' },
    ],
  },
  {
    key: 'nutrition',
    label: 'Eating habits',
    kind: 'choice',
    required: true,
    section: 'lifestyle',
    options: [
      { value: 'regular', label: 'Regular, balanced meals' },
      { value: 'irregular', label: 'Irregular meals or long gaps' },
      { value: 'restricted', label: 'A restricted or special diet' },
    ],
  },
  { key: 'nutritionNotes', label: 'Anything else about how you eat', kind: 'text', maxLength: 280, multiline: true, required: false, section: 'lifestyle' },
  {
    key: 'alcohol',
    label: 'How often you drink alcohol',
    kind: 'choice',
    required: true,
    section: 'lifestyle',
    addedLater: true,
    options: [
      { value: 'never', label: 'Never' },
      { value: 'monthly', label: 'A few times a month or less' },
      { value: 'weekly', label: '1 to 3 days a week' },
      { value: 'most_days', label: '4 or more days a week' },
      RATHER_NOT_SAY,
    ],
  },
  {
    key: 'tobacco',
    label: 'Smoking or tobacco',
    kind: 'choice',
    required: true,
    section: 'lifestyle',
    addedLater: true,
    help: 'Cigarettes, beedis, vaping, or chewing tobacco.',
    options: [
      { value: 'never', label: 'Never' },
      { value: 'quit', label: 'I used to, and have stopped' },
      { value: 'sometimes', label: 'Sometimes' },
      { value: 'daily', label: 'Daily' },
      RATHER_NOT_SAY,
    ],
  },
  {
    key: 'caffeine',
    label: 'Tea, coffee, or energy drinks a day',
    kind: 'choice',
    required: true,
    section: 'lifestyle',
    addedLater: true,
    help: 'A cup of tea or coffee, or a can of energy drink, counts as one.',
    options: [
      { value: 'none', label: 'None' },
      { value: 'one_two', label: '1 or 2' },
      { value: 'three_four', label: '3 or 4' },
      { value: 'five_plus', label: '5 or more' },
    ],
  },
  {
    key: 'conditions',
    label: 'Long-term health conditions',
    kind: 'multi',
    required: true,
    section: 'health',
    addedLater: true,
    help: 'Tick every one you have been told you have.',
    options: [
      { value: 'high_blood_pressure', label: 'High blood pressure' },
      { value: 'diabetes', label: 'Diabetes' },
      { value: 'thyroid', label: 'Thyroid condition' },
      { value: 'asthma', label: 'Asthma' },
      { value: 'heart', label: 'Heart condition' },
      { value: 'other', label: 'Another long-term condition' },
      { value: 'none', label: 'None of these', exclusive: true },
      { ...RATHER_NOT_SAY, exclusive: true },
      // The first form asked one question, "Heart or other health conditions", whose answers upgradeStored maps here.
      { value: 'heart_or_bp', label: 'A heart or blood pressure condition', retired: true },
    ],
  },
  { key: 'healthNotes', label: 'Details of any condition', kind: 'text', maxLength: 500, multiline: true, required: false, section: 'health', help: 'What it is, since when, and how it is managed. Only if you want your coach to know.' },
  {
    key: 'pastConditions',
    label: 'Past health conditions or surgeries',
    kind: 'text',
    maxLength: 500,
    multiline: true,
    required: false,
    section: 'health',
    addedLater: true,
    help: 'Such as a knee operation in 2022, or an illness you have recovered from. Leave empty if none.',
  },
  {
    key: 'injuries',
    label: 'Injuries or pain you have now',
    kind: 'text',
    maxLength: 500,
    multiline: true,
    required: false,
    section: 'health',
    help: 'Where it hurts, since when, and whether it hurts during runs, after them, or all the time. Leave empty if none.',
  },
  {
    key: 'pastInjuries',
    label: 'Past injuries',
    kind: 'text',
    maxLength: 500,
    multiline: true,
    required: false,
    section: 'health',
    addedLater: true,
    help: 'Where, roughly when, and whether it still hurts. One per line, such as: Right knee, 2024, healed. Leave empty if none.',
  },
  {
    key: 'onMedication',
    label: 'Do you take any regular medication?',
    kind: 'choice',
    required: true,
    section: 'health',
    addedLater: true,
    options: [
      { value: 'no', label: 'No' },
      { value: 'yes', label: 'Yes' },
      RATHER_NOT_SAY,
    ],
  },
  {
    key: 'medications',
    label: 'Which medication, and what it is for',
    kind: 'text',
    maxLength: 500,
    multiline: true,
    required: false,
    section: 'health',
    help: 'Include supplements. Some medicines, such as beta blockers, change your heart rate in training.',
  },
] as const satisfies readonly IntakeQuestion[]

type Spec = (typeof INTAKE_QUESTIONS)[number]
export type IntakeKey = Spec['key']

type OptionValue<Q> = Q extends { options: readonly (infer O)[] } ? (O extends { value: infer V } ? V : never) : never

type ValueOf<Q extends Spec> = Q extends { kind: 'choice' }
  ? OptionValue<Q>
  : Q extends { kind: 'multi' } ? readonly OptionValue<Q>[]
    : Q extends { kind: 'number' } ? number
      : Q extends { kind: 'time' } ? Seconds
        : string

/**
 * One value per question. A required answer is present, except one `addedLater`, which an earlier intake lacks; an
 * optional one is null when left empty.
 */
export type IntakeAnswers = {
  readonly [Q in Spec as Q['key']]: Q['required'] extends true ? (Q extends { addedLater: true } ? ValueOf<Q> | null : ValueOf<Q>) : ValueOf<Q> | null
}

export const INTAKE_KEYS: readonly IntakeKey[] = INTAKE_QUESTIONS.map((q) => q.key)

const TIME = /^(?:(\d):([0-5]\d)|(\d{1,3})):([0-5]\d)$/

/** `mm:ss` with minutes past 59 allowed, as runners write a 10K, or `h:mm:ss`. */
export const parseRaceTime = (raw: string): Seconds | null => {
  const match = TIME.exec(raw)
  if (!match) return null
  const [, hours, hourMinutes, plainMinutes, seconds] = match
  return (Number(hours ?? 0) * 3600 + Number(hourMinutes ?? plainMinutes) * 60 + Number(seconds)) as Seconds
}

export const formatRaceTime = (total: Seconds): string => {
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

// A JSON client may send numbers as numbers, and stored answers carry times as seconds.
const textOf = (raw: unknown): string => (typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : firstOf(raw))

// A checklist arrives as an array (JSON, stored answers) or as one comma-separated field (a form value written back).
const picksOf = (raw: unknown): string[] => [...new Set(valuesOf(raw).flatMap((value) => value.split(',')).map((value) => value.trim()).filter(Boolean))]

const NUMBER = /^\d{1,4}(?:\.\d{1,2})?$/

/** `submit` is a member saving now; `stored` is a saved row read back, which may predate a question or an option change. */
type ParseMode = 'submit' | 'stored'

const optionsFor = (question: { options: readonly Option[] }, mode: ParseMode) =>
  mode === 'stored' ? question.options : question.options.filter((option) => !option.retired)

const parseChecklist = (question: Extract<IntakeQuestion, { kind: 'multi' }>, raw: unknown, mode: ParseMode): FieldResult<unknown> => {
  const picked = picksOf(raw)
  if (picked.length === 0) return question.required ? err('Tick at least one.') : ok(null)
  const options = optionsFor(question, mode)
  if (picked.some((value) => !options.some((option) => option.value === value))) return err('Choose from the options.')
  const alone = options.find((option) => option.exclusive && picked.includes(option.value))
  if (alone && picked.length > 1) return err(`Tick "${alone.label}" on its own, or untick it.`)
  return ok(options.filter((option) => picked.includes(option.value)).map((option) => option.value))
}

const parseAnswer = (question: IntakeQuestion, raw: unknown, today: LocalDate, mode: ParseMode): FieldResult<unknown> => {
  if (mode === 'stored' && question.addedLater && raw === undefined) return ok(null)
  if (question.kind === 'multi') return parseChecklist(question, raw, mode)
  const text = textOf(raw)
  if (text === '') return question.required ? err('Answer this question.') : ok(null)
  switch (question.kind) {
    case 'choice':
      return optionsFor(question, mode).some((option) => option.value === text) ? ok(text) : err('Choose one of the options.')
    case 'number': {
      const [low, high] = question.range(today)
      const value = Number(text.replace(',', '.'))
      const valid = NUMBER.test(text.replace(',', '.')) && (!question.integer || Number.isInteger(value)) && value >= low && value <= high
      return valid ? ok(value) : err(`Enter a ${question.integer ? 'whole number' : 'number'} from ${low} to ${high}.`)
    }
    case 'time': {
      const seconds = typeof raw === 'number' && Number.isInteger(raw) ? (raw as Seconds) : parseRaceTime(text)
      const [low, high] = question.range
      if (seconds === null) return err('Enter the time as minutes:seconds, such as 28:45, or hours:minutes:seconds.')
      return seconds >= low && seconds <= high ? ok(seconds) : err(`Enter a time from ${formatRaceTime(low)} to ${formatRaceTime(high)}.`)
    }
    case 'text':
      return Array.from(text).length <= question.maxLength ? ok(text) : err(`Keep this under ${question.maxLength} characters.`)
  }
}

const parseWith = (raw: unknown, today: LocalDate, mode: ParseMode): Result<IntakeAnswers, FieldErrors> => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return err({ answers: 'Send the answers as an object.' })
  const fields = raw as RawInput
  const strays = Object.keys(fields).filter((key) => !(INTAKE_KEYS as readonly string[]).includes(key))
  const parsed = collect(Object.fromEntries(INTAKE_QUESTIONS.map((q) => [q.key, parseAnswer(q, fields[q.key], today, mode)])))
  if (strays.length === 0) return parsed as Result<IntakeAnswers, FieldErrors>
  return err({ ...(parsed.ok ? {} : parsed.error), ...Object.fromEntries(strays.map((key) => [key, 'This is not an intake question.'])) })
}

/**
 * A member's answers as they submit them: every question's answer, or an error per field. A key that names no
 * question is refused, so a client cannot store something the club never asked for. Times arrive as text or seconds.
 */
export const parseIntakeAnswers = (raw: unknown, today: LocalDate): Result<IntakeAnswers, FieldErrors> => parseWith(raw, today, 'submit')

/** The first form's single health question, by its stored values, as the conditions checklist records it now. */
const FIRST_HEALTH_ANSWERS: Readonly<Record<string, string>> = { none: 'none', cardiovascular: 'heart_or_bp', other: 'other', undisclosed: 'undisclosed' }

/** Maps keys the form no longer asks to the questions that replaced them. An unknown old value is left to fail. */
const upgradeStored = (fields: RawInput): RawInput => {
  if (!('healthCondition' in fields)) return fields
  const { healthCondition, ...rest } = fields
  if ('conditions' in rest) return rest
  const mapped = typeof healthCondition === 'string' ? FIRST_HEALTH_ANSWERS[healthCondition] : undefined
  return { ...rest, conditions: mapped === undefined ? healthCondition : [mapped] }
}

/**
 * A saved intake read back. Unlike a submission it accepts a row saved before a question was `addedLater` (that
 * answer is null) and options since retired, and it maps the first form's keys. A row that still fails is unreadable.
 */
export const parseStoredIntake = (raw: unknown, today: LocalDate): Result<IntakeAnswers, FieldErrors> =>
  parseWith(typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? upgradeStored(raw as RawInput) : raw, today, 'stored')

/** Required questions a saved intake has no answer to, because they were added after it was saved. */
export const missingIntakeAnswers = (answers: IntakeAnswers): readonly IntakeKey[] =>
  INTAKE_QUESTIONS.filter((q) => q.required && answers[q.key] === null).map((q) => q.key)

export type IntakeSubmission = { answers: IntakeAnswers; shareWithCoach: boolean }

const yes = (raw: unknown) => raw === true || ['on', 'true', 'yes'].includes(firstOf(raw))

/** A save needs consent every time: it is what `consented_at` records. */
export const parseIntakeSubmission = (raw: RawInput, today: LocalDate): Result<IntakeSubmission, FieldErrors> => {
  const answers = parseIntakeAnswers(raw.answers, today)
  const consent = yes(raw.consent) ? null : { consent: 'Tick the box to let ERC store your answers.' }
  if (!answers.ok || consent) return err({ ...(answers.ok ? {} : answers.error), ...consent })
  return ok({ answers: answers.value, shareWithCoach: yes(raw.shareWithCoach) })
}

const questionOf = (key: IntakeKey): IntakeQuestion => INTAKE_QUESTIONS.find((q) => q.key === key) as IntakeQuestion

/** The answer as the form field holds it, for showing a saved intake again. A checklist joins its values with commas. */
export const intakeFieldValue = (key: IntakeKey, value: IntakeAnswers[IntakeKey]): string => {
  if (value === null) return ''
  if (Array.isArray(value)) return value.join(',')
  return questionOf(key).kind === 'time' ? formatRaceTime(value as Seconds) : String(value)
}

/** "A", "A and B", "A, B, and C". */
const listOf = (items: readonly string[]): string =>
  items.length <= 2 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`

const labelOf = (question: { options: readonly Option[] }, value: unknown) => question.options.find((option) => option.value === value)?.label ?? String(value)

/** The answer as a reader sees it: a choice by its label, a number with its unit. Null when left empty. */
export const intakeAnswerText = (key: IntakeKey, value: IntakeAnswers[IntakeKey]): string | null => {
  if (value === null) return null
  const question = questionOf(key)
  switch (question.kind) {
    case 'choice':
      return labelOf(question, value)
    case 'multi':
      return listOf((value as readonly string[]).map((item) => labelOf(question, item)))
    case 'number':
      return question.unit ? `${value} ${question.unit}` : String(value)
    case 'time':
      return formatRaceTime(value as Seconds)
    case 'text':
      return String(value)
  }
}
