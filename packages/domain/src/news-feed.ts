import type { NewsCategory } from './news'
import { todayIn, type HttpsUrl, type Instant, type LocalDate, type Slug } from './primitives'

/** One RSS or Atom feed the news ingest reads. Every item it keeps becomes a draft for staff, never a published story. */
export type NewsFeed = {
  /** Stable and short, stored on each draft so staff can see where it came from. */
  key: string
  /** Shown to staff, and used as the source name when an item does not name its publisher. */
  name: string
  url: string
  category: NewsCategory
  /** When set, only items whose title or description match are kept. */
  match?: RegExp
}

export type FeedEntry = { title: string; link: string; description: string; publishedAt: Instant | null; sourceName: string | null }

const NAMED: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

const decodeEntities = (text: string) =>
  text.replace(/&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]{2,8});/gi, (whole, name: string) => {
    if (name[0] !== '#') return NAMED[name.toLowerCase()] ?? whole
    const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

/** Element text as a reader sees it: CDATA unwrapped, entities decoded, markup removed, whitespace collapsed. */
const plain = (raw: string) => {
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, inner: string) => inner.replace(/&/g, '&amp;'))
  const html = decodeEntities(unwrapped)
  return decodeEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

const element = (block: string, name: string): string | null => {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(block)
  return match ? (match[1] ?? '') : null
}

const attribute = (tag: string, name: string): string | null => {
  const match = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag)
  return match ? decodeEntities(match[2] ?? match[3] ?? '') : null
}

/** Atom gives links as attributes; the page is the `alternate` one, which is also the default when `rel` is missing. */
const atomLink = (block: string): string | null => {
  for (const tag of block.match(/<link\b[^>]*>/gi) ?? []) {
    const rel = attribute(tag, 'rel')
    const href = attribute(tag, 'href')
    if (href && (rel === null || rel === 'alternate')) return href
  }
  return null
}

const instantFrom = (raw: string | null): Instant | null => {
  if (!raw) return null
  const time = Date.parse(plain(raw))
  return Number.isNaN(time) ? null : (new Date(time).toISOString() as Instant)
}

const entryOf = (block: string): FeedEntry | null => {
  const title = plain(element(block, 'title') ?? '')
  const rssLink = element(block, 'link')
  const link = (rssLink !== null && plain(rssLink) !== '' ? plain(rssLink) : atomLink(block)) ?? ''
  if (!title || !link) return null
  const source = element(block, 'source')
  const sourceName = source === null ? null : plain(source) || null
  return {
    title,
    link,
    description: plain(element(block, 'description') ?? element(block, 'summary') ?? element(block, 'content') ?? ''),
    publishedAt: instantFrom(element(block, 'pubDate') ?? element(block, 'published') ?? element(block, 'updated') ?? element(block, 'dc:date')),
    sourceName,
  }
}

/** The items of an RSS 2.0 feed or the entries of an Atom feed, in feed order. Anything without a title and a link is skipped. */
export const parseFeed = (xml: string): FeedEntry[] => {
  const blocks = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi), ...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)]
  return blocks.flatMap((match) => {
    const entry = entryOf(match[1] ?? '')
    return entry ? [entry] : []
  })
}

const TRACKING_PARAM = /^(utm_[a-z_]*|fbclid|gclid|mc_cid|mc_eid)$/i

/**
 * The address a story is filed under, so the same story from two feeds, or tagged two ways, is one item: https, no
 * fragment, no tracking parameters. Null for anything that is not a web address.
 */
export const normaliseSourceUrl = (raw: string): HttpsUrl | null => {
  const match = /^https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+(?::\d{1,5})?)([/?][^\s#]*)?(#\S*)?$/i.exec(raw.trim())
  if (!match) return null
  const host = (match[1] ?? '').toLowerCase()
  const rest = match[2] ?? '/'
  const queryAt = rest.indexOf('?')
  const path = queryAt === -1 ? rest : rest.slice(0, queryAt)
  const query = queryAt === -1 ? '' : rest.slice(queryAt + 1)
  const kept = query.split('&').filter((pair) => pair !== '' && !TRACKING_PARAM.test(pair.split('=')[0] ?? ''))
  return `https://${host}${path || '/'}${kept.length > 0 ? `?${kept.join('&')}` : ''}` as HttpsUrl
}

/** A Google News link only redirects to the story, so staff replace it with the publisher's own address before publishing. */
export const isGoogleNewsUrl = (url: string): boolean => /^https?:\/\/news\.google\.com(?:[:/?#]|$)/i.test(url.trim())

export const NEWS_HEADLINE_MAX = 120

const fnv1a = (text: string) => {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

const slugWords = (title: string) =>
  title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Made from the title, with a short hash of the address so two stories with the same title still get two slugs. */
export const feedSlug = (title: string, url: string): Slug => {
  const words = slugWords(title)
  const cut = words.length > 60 ? words.slice(0, 60).replace(/-[^-]*$/, '') : words
  return `${cut || 'news'}-${fnv1a(url)}` as Slug
}

const shortened = (text: string, max: number) => {
  const chars = Array.from(text)
  if (chars.length <= max) return text
  const cut = chars.slice(0, max - 3).join('')
  return `${cut.replace(/\s+\S*$/, '') || cut}...`
}

/** Google News appends " - Publisher" to every title; the publisher is already the source name. */
const titleWithoutPublisher = (title: string, publisher: string | null) =>
  publisher && title.endsWith(` - ${publisher}`) ? title.slice(0, -(publisher.length + 3)).trim() : title

/** Google News sometimes names a publisher by its address; a name reads better without the scheme and the `www.`. */
const publisherName = (raw: string) =>
  raw
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/+$/, '')
    .trim()

/** What the ingest writes for one feed item. The summary is left for staff to write. */
export type FeedDraft = {
  url: HttpsUrl
  headline: string
  originalTitle: string
  slug: Slug
  sourceName: string
  publishedOn: LocalDate
  category: NewsCategory
  feed: string
}

export type FeedSkip = 'no_link' | 'no_match' | 'too_old'

/**
 * Turns a feed item into a draft, or says why it is skipped. An item with no date is taken as today's, since some
 * official feeds carry none; an item older than `maxAgeDays` is skipped so a first run does not file a feed's archive.
 */
export const draftFromEntry = (entry: FeedEntry, feed: NewsFeed, now: Date, maxAgeDays: number): { ok: true; value: FeedDraft } | { ok: false; error: FeedSkip } => {
  const url = normaliseSourceUrl(entry.link)
  if (!url) return { ok: false, error: 'no_link' }
  if (feed.match && !feed.match.test(`${entry.title} ${entry.description}`)) return { ok: false, error: 'no_match' }
  if (entry.publishedAt && now.getTime() - Date.parse(entry.publishedAt) > maxAgeDays * 86_400_000) return { ok: false, error: 'too_old' }
  const title = titleWithoutPublisher(entry.title, entry.sourceName)
  return {
    ok: true,
    value: {
      url,
      headline: shortened(title, NEWS_HEADLINE_MAX),
      originalTitle: title,
      slug: feedSlug(title, url),
      sourceName: (entry.sourceName && publisherName(entry.sourceName)) || feed.name,
      publishedOn: todayIn('Asia/Kolkata', entry.publishedAt ? new Date(entry.publishedAt) : now),
      category: feed.category,
      feed: feed.key,
    },
  }
}

const comparable = (text: string) => text.toLowerCase().replace(/\.\.\.$/, '').replace(/\s+/g, ' ').trim()

/** True while a headline is still the feed's title, or a cut of it: staff must write the club's own before publishing. */
export const isFeedTitle = (headline: string, originalTitle: string): boolean => {
  const ours = comparable(headline)
  return ours !== '' && comparable(originalTitle).startsWith(ours)
}
