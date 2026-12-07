import { collect, firstOf, textBetween, type FieldErrors, type FieldResult } from './form-fields'
import type { RawInput } from './members'
import { addDays, err, ok, type Id, type LocalDate, type Result } from './primitives'

export const NEWS_CATEGORIES = [
  { key: 'running', label: 'Running' },
  { key: 'cycling', label: 'Cycling' },
  { key: 'gear', label: 'Gear' },
  { key: 'official', label: 'Official notices' },
] as const
export type NewsCategory = (typeof NEWS_CATEGORIES)[number]['key']

export const parseNewsCategory = (raw: unknown): NewsCategory | null => NEWS_CATEGORIES.find(({ key }) => key === firstOf(raw))?.key ?? null

export const newsCategoryLabel = (category: NewsCategory): string => NEWS_CATEGORIES.find(({ key }) => key === category)?.label ?? category

export const NEWS_COMMENT_MAX = 1000
/** Comments one member may send in an hour: plenty for a conversation, too few to flood the queue. */
export const NEWS_COMMENTS_PER_HOUR = 10

/**
 * News the home page strip shows: dated today or yesterday in the club's time zone. `publishedOn` is the source's
 * calendar date with no time, so "the last 24 hours" is read as the last two calendar days; a story from late last
 * night still counts this morning, and nothing older than yesterday does.
 */
export const freshNewsSince = (today: LocalDate): LocalDate => addDays(today, -1)

export const isFreshNews = (publishedOn: LocalDate, today: LocalDate): boolean => publishedOn >= freshNewsSince(today) && publishedOn <= today

const newsIdOf = (raw: unknown): FieldResult<Id<'news'>> => {
  const text = typeof raw === 'number' && Number.isFinite(raw) ? String(raw) : firstOf(raw)
  return /^[1-9]\d{0,9}$/.test(text) ? ok(Number(text) as Id<'news'>) : err('That news link is not valid.')
}

const yesOrNo = (raw: unknown): FieldResult<boolean> => {
  if (typeof raw === 'boolean') return ok(raw)
  const text = firstOf(raw)
  return text === 'true' ? ok(true) : text === 'false' ? ok(false) : err('Say whether you like it.')
}

export type NewsRef = { news: Id<'news'> }

export const parseNewsRef = (raw: RawInput): Result<NewsRef, FieldErrors> => collect({ news: newsIdOf(raw.news) })

/** The state the member wants, not a toggle, so sending the same form twice leaves one like. */
export type NewsLike = { news: Id<'news'>; liked: boolean }

export const parseNewsLike = (raw: RawInput): Result<NewsLike, FieldErrors> => collect({ news: newsIdOf(raw.news), liked: yesOrNo(raw.liked) })

export type NewsCommentDraft = { news: Id<'news'>; text: string }

/** Line breaks are kept, since a comment is read as paragraphs; runs of spaces within a line are not. */
const plainText = (raw: unknown) =>
  firstOf(raw)
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')

export const parseNewsComment = (raw: RawInput): Result<NewsCommentDraft, FieldErrors> =>
  collect({ news: newsIdOf(raw.news), text: textBetween(plainText(raw.text), 1, NEWS_COMMENT_MAX, 'your comment') })
