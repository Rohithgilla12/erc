import config from '@payload-config'
import { freshNewsSince, parseLocalDate, parseNewsCategory, type HttpsUrl, type Id, type Instant, type ListPage, type LocalDate, type NewsCategory, type Slug } from '@erc/domain'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { collectionTag } from '@/cms/revalidate'
import type { News as NewsDoc } from '@/payload-types'

import { fail, nonEmpty, parsing, slugOf, type Logger } from './published'

export const NEWS_PER_PAGE = 12

export const newsPath = (item: { slug: string }) => `/news/${item.slug}`

/** A published news item. `race` is set only while the related race is approved, so a link never leads to a 404. */
export type NewsItem = {
  id: Id<'news'>
  slug: Slug
  headline: string
  summary: string
  sourceUrl: HttpsUrl
  sourceName: string
  publishedOn: LocalDate
  /** Null for an item staff have not filed under a category yet; it shows under All only. */
  category: NewsCategory | null
  race: { slug: Slug; name: string } | null
  updatedAt: Instant
}

// The related race is a record, so the race tag is here too: unapproving a race takes its link off cached news.
const cachedRead = <A extends unknown[], R>(key: string, read: (payload: Payload, ...args: A) => Promise<R>) =>
  unstable_cache(async (...args: A) => read(await getPayload({ config }), ...args), [key], {
    tags: [collectionTag('news'), collectionTag('races')],
    revalidate: 3600,
  })

const anonymous = { overrideAccess: false, draft: false, depth: 1 } as const

const httpsUrl = (value: string | null | undefined, field: string): HttpsUrl => {
  try {
    if (value && new URL(value).protocol === 'https:') return value as HttpsUrl
  } catch {
    // An unparseable URL fails the same way as a non-https one.
  }
  return fail(field)
}

const raceOf = (race: NewsDoc['relatedRace']): NewsItem['race'] =>
  typeof race === 'object' && race !== null && race.moderation.state === 'approved' ? { slug: slugOf(race.slug), name: race.name } : null

/** The one mapping from a CMS document to a public news item. */
export const parseNewsDoc = (doc: NewsDoc) =>
  parsing(
    (): NewsItem => {
      const publishedOn = parseLocalDate(doc.publishedOn ?? '')
      return {
        id: doc.id as Id<'news'>,
        slug: slugOf(doc.slug),
        headline: nonEmpty(doc.headline, 'headline'),
        summary: nonEmpty(doc.summary, 'summary'),
        sourceUrl: httpsUrl(doc.sourceUrl, 'sourceUrl'),
        sourceName: nonEmpty(doc.sourceName, 'sourceName'),
        publishedOn: publishedOn.ok ? publishedOn.value : fail('publishedOn'),
        category: doc.category ? (parseNewsCategory(doc.category) ?? fail('category')) : null,
        race: raceOf(doc.relatedRace),
        updatedAt: doc.updatedAt as Instant,
      }
    },
  )

const parseAll = (docs: readonly NewsDoc[], logger: Logger) =>
  docs.flatMap((doc) => {
    const parsed = parseNewsDoc(doc)
    if (parsed.ok) return [parsed.value]
    logger.error({ news: doc.id, slug: doc.slug, field: parsed.error }, 'Skipping a news item that does not parse')
    return []
  })

/** Uncached; pages call `findNews`. Exported for scripts that run outside Next.js. */
export async function queryNews(payload: Payload, page: number, limit = NEWS_PER_PAGE, category: NewsCategory | null = null): Promise<ListPage<NewsItem>> {
  const result = await payload.find({
    collection: 'news',
    ...anonymous,
    sort: ['-publishedOn', '-id'],
    limit,
    page,
    ...(category ? { where: { category: { equals: category } } } : {}),
  })
  return { items: parseAll(result.docs, payload.logger), total: result.totalDocs, page, totalPages: Math.max(1, result.totalPages) }
}

const readNewsPage = cachedRead('news:list', (payload, page: number, category: NewsCategory | null) => queryNews(payload, page, NEWS_PER_PAGE, category))

/**
 * Published news, newest first, in one category when asked. A page past the end gives the last page; page 1 is read
 * first so it never becomes a key.
 */
export const findNews = cache(async (page: number, category: NewsCategory | null = null): Promise<ListPage<NewsItem>> => {
  const first = await readNewsPage(1, category)
  const last = Math.min(page, first.totalPages)
  return last === 1 ? first : readNewsPage(last, category)
})

export const FRESH_NEWS_MAX = 5

/** Uncached; the home page calls `findFreshNews`. Published items dated from `since` to `today`, newest first. */
export async function queryFreshNews(payload: Payload, since: LocalDate, today: LocalDate): Promise<NewsItem[]> {
  const { docs } = await payload.find({
    collection: 'news',
    ...anonymous,
    where: { and: [{ publishedOn: { greater_than_equal: since } }, { publishedOn: { less_than_equal: today } }] },
    sort: ['-publishedOn', '-id'],
    limit: FRESH_NEWS_MAX,
    pagination: false,
  })
  return parseAll(docs, payload.logger)
}

const readFreshNews = cachedRead('news:fresh', queryFreshNews)

/** News for the home strip: dated today or yesterday in IST. The day is part of the key, so midnight moves the window. */
export const findFreshNews = cache((today: LocalDate) => readFreshNews(freshNewsSince(today), today))

const readSlugs = cachedRead('news:slugs', async (payload): Promise<string[]> => {
  const { docs } = await payload.find({ collection: 'news', ...anonymous, depth: 0, pagination: false, select: { slug: true } })
  return docs.map((doc) => doc.slug)
})

/** Uncached; pages call `getNewsItem`. Exported for scripts that run outside Next.js. */
export async function newsBySlug(payload: Payload, slug: string): Promise<NewsItem | null> {
  const { docs } = await payload.find({ collection: 'news', ...anonymous, where: { slug: { equals: slug } }, limit: 1, pagination: false })
  return parseAll(docs, payload.logger)[0] ?? null
}

const readItem = cachedRead('news:get', newsBySlug)

/** A published item by slug. Unknown slugs are answered from the cached slug list, so a made-up URL adds no cache entry. */
export const getNewsItem = cache(async (slug: string): Promise<NewsItem | null> => ((await readSlugs()).includes(slug) ? readItem(slug) : null))

/** Uncached and per request: a like shows at once, and a count is one indexed lookup. */
export const newsLikeCount = cache(async (news: Id<'news'>): Promise<number> => {
  const payload = await getPayload({ config })
  const { rows } = await payload.db.drizzle.execute(sql`SELECT count(*)::int AS n FROM news_likes WHERE news_id = ${news}`)
  return (rows[0] as { n: number } | undefined)?.n ?? 0
})

/** Who wrote a comment as the public sees them: their approved athlete name while their profile is public, else "ERC member". */
export type NewsCommentAuthor = { name: string; path: string | null }

export type PublicNewsComment = { id: number; author: NewsCommentAuthor; text: string; at: Instant }

type CommentRow = { id: number; text: string; created_at: Date | string; author_name: string | null; author_slug: string | null }

/** Uncached; pages call `getNewsComments`. Approved comments on one item, oldest first, so a conversation reads in order. */
export async function queryNewsComments(payload: Payload, news: Id<'news'>): Promise<PublicNewsComment[]> {
  const { rows } = await payload.db.drizzle.execute(sql`
    SELECT c.id, c.text, c.created_at, a.name AS author_name, a.slug AS author_slug
    FROM news_comments c
    LEFT JOIN athletes a ON a.member_id = c.member_id AND a.moderation_state = 'approved' AND a.visibility_profile = 'public'
    WHERE c.news_id = ${news} AND c.moderation_state = 'approved'
    ORDER BY c.created_at, c.id`)
  return (rows as CommentRow[]).map((row) => ({
    id: row.id,
    author: row.author_name && row.author_slug ? { name: row.author_name, path: `/athletes/${row.author_slug}` } : { name: 'ERC member', path: null },
    text: row.text,
    at: new Date(row.created_at).toISOString() as Instant,
  }))
}

/** Tagged with athletes too, so an athlete who hides their profile stops being named under their comments. */
export const getNewsComments = unstable_cache(async (news: Id<'news'>) => queryNewsComments(await getPayload({ config }), news), ['news:comments'], {
  tags: [collectionTag('newsComments'), collectionTag('athletes')],
  revalidate: 3600,
})
