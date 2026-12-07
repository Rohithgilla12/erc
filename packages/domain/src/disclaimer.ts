import { err, isUuid, ok, parseSlug, type Result, type Slug } from './primitives'

/**
 * The no-liability notice shown before every Learn article, training plan, and plan PDF. A reader accepts one version;
 * new wording needs a new version, so everyone sees and accepts the new text. The text is ASCII because the plan PDFs
 * print it in a standard font. A lawyer should review it before it is relied on.
 */
export const DISCLAIMER = {
  version: '2026-12-07',
  title: 'Before you read',
  paragraphs: [
    'This is general information for adults who run. It is not medical advice, and it cannot take account of your health, your history, or any condition you have.',
    'Check with your coach, or with a doctor or another qualified health professional, before you change your training, diet, supplements, or medication. This matters most if you have a medical condition, are pregnant, or take regular medication.',
    'You use this information at your own risk. Endurance Run Club accepts no liability for any injury, illness, loss, or damage that follows from changes you make because of it.',
  ],
  tick: 'I have read this and I accept it.',
} as const

export type DisclaimerVersion = (typeof DISCLAIMER)['version']

/** The accepted version is remembered for a year; after that, or after new wording, the reader is asked again. */
export const DISCLAIMER_COOKIE_MAX_AGE_S = 365 * 24 * 60 * 60

/** What a reader can accept the disclaimer on. A plan's PDF counts as the plan. */
export const CONSENT_CONTENT_KINDS = ['article', 'plan'] as const
export type ConsentContentKind = (typeof CONSENT_CONTENT_KINDS)[number]

export type ConsentSubject = { kind: ConsentContentKind; slug: Slug }

export const hasAcceptedDisclaimer = (cookieValue: string | null | undefined): boolean => cookieValue === DISCLAIMER.version

/** The page a consent returns to. Built from the parsed subject, never from a URL the request sent, so it cannot redirect elsewhere. */
export const consentSubjectPath = ({ kind, slug }: ConsentSubject): string => (kind === 'article' ? `/learn/${slug}` : `/plans/${slug}`)

export type ConsentFormError = 'invalid' | 'not_ticked'

/**
 * The accept form: which content, and the tick. `invalid` means a forged or broken form, which gets no return path;
 * `not_ticked` keeps the subject so the reader goes back to the same page with a message.
 */
export function parseConsentForm(
  form: Readonly<Record<string, unknown>>,
): Result<ConsentSubject, { kind: 'invalid' } | { kind: 'not_ticked'; subject: ConsentSubject }> {
  const kind = CONSENT_CONTENT_KINDS.find((candidate) => candidate === form.kind)
  const slug = typeof form.slug === 'string' ? parseSlug(form.slug) : null
  if (!kind || !slug?.ok) return err({ kind: 'invalid' })
  const subject = { kind, slug: slug.value }
  return form.accept === 'yes' ? ok(subject) : err({ kind: 'not_ticked', subject })
}

/** The anonymous id kept in its own cookie: a random UUID, or nothing if the cookie was tampered with. */
export const parseAnonymousConsentId = (value: string | null | undefined): string | null => (value && isUuid(value) ? value.toLowerCase() : null)
