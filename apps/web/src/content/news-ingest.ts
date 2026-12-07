import { randomBytes } from 'node:crypto'

import { draftFromEntry, instantOf, parseFeed, type FeedDraft, type Instant, type NewsFeed } from '@erc/domain'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import { NEWS_FEEDS } from './news-feeds'

/** Items older than this are left alone, so a first run, or a feed's archive, does not file weeks of stories. */
const MAX_AGE_DAYS = 3
/** Per feed per run, so one noisy feed cannot bury the drafts list. */
const MAX_PER_FEED = 5
const FETCH_TIMEOUT_MS = 15_000
const MAX_FEED_BYTES = 3_000_000

/** Staff see this account as the author of every filed draft. It is an author, so it could not publish if asked to. */
export const INGEST_STAFF_EMAIL = 'news-ingest@erc.invalid'

export type FeedReport = { feed: string; ok: boolean; error?: string; items: number; filed: number; known: number; skipped: number }
export type IngestReport = { at: Instant; filed: number; feeds: FeedReport[] }

export type FetchText = (url: string) => Promise<string>

const fetchFeedText: FetchText = async (url) => {
  const response = await fetch(url, {
    // PIB refuses a user agent that carries a web address, so this one names the club's tool and nothing more.
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; ERC-news-ingest/1.0)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' },
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const text = await response.text()
  if (text.length > MAX_FEED_BYTES) throw new Error('Feed is too large')
  return text
}

/** Nobody signs in as it, so it is made with a random password the first time and never needs one again. */
async function ingestStaff(payload: Payload) {
  const { docs } = await payload.find({ collection: 'staff', where: { email: { equals: INGEST_STAFF_EMAIL } }, limit: 1, depth: 0, overrideAccess: true })
  const staff =
    docs[0] ??
    (await payload.create({
      collection: 'staff',
      data: { email: INGEST_STAFF_EMAIL, password: randomBytes(32).toString('base64url'), role: 'author' },
      overrideAccess: true,
      context: { skipRevalidation: true },
    }))
  return { ...staff, collection: 'staff' as const }
}

type Staff = Awaited<ReturnType<typeof ingestStaff>>

/**
 * Claims the address first: the primary key lets only one run file it, and the row stays after staff delete a draft,
 * so a story thrown away is not filed again. A story already on the site, however it got there, is only recorded.
 */
async function file(payload: Payload, staff: Staff, draft: FeedDraft, now: Date): Promise<'filed' | 'known'> {
  const db = payload.db.drizzle
  const claimed = await db.execute(sql`INSERT INTO news_feed_items (url, feed) VALUES (${draft.url}, ${draft.feed}) ON CONFLICT (url) DO NOTHING RETURNING url`)
  if (claimed.rows.length === 0) return 'known'
  const [existing] = (await db.execute(sql`SELECT id FROM news WHERE source_url = ${draft.url} LIMIT 1`)).rows as { id: number }[]
  if (existing) {
    await db.execute(sql`UPDATE news_feed_items SET news_id = ${existing.id} WHERE url = ${draft.url}`)
    return 'known'
  }
  try {
    const doc = await payload.create({
      collection: 'news',
      draft: true,
      user: staff,
      overrideAccess: false,
      // A draft is not on any public page, so there is nothing to expire.
      context: { skipRevalidation: true },
      data: {
        headline: draft.headline,
        slug: draft.slug,
        summary: '',
        category: draft.category,
        sourceUrl: draft.url,
        sourceName: draft.sourceName,
        publishedOn: draft.publishedOn,
        ingest: { feed: draft.feed, originalTitle: draft.originalTitle, fetchedAt: now.toISOString() },
        _status: 'draft',
      },
    })
    await db.execute(sql`UPDATE news_feed_items SET news_id = ${doc.id} WHERE url = ${draft.url}`)
    return 'filed'
  } catch (error) {
    // Released so the next run tries again.
    await db.execute(sql`DELETE FROM news_feed_items WHERE url = ${draft.url}`)
    throw error
  }
}

async function ingestFeed(payload: Payload, staff: Staff, feed: NewsFeed, entries: ReturnType<typeof parseFeed>, now: Date): Promise<FeedReport> {
  const report: FeedReport = { feed: feed.key, ok: true, items: entries.length, filed: 0, known: 0, skipped: 0 }
  for (const entry of entries) {
    if (report.filed >= MAX_PER_FEED) break
    const drafted = draftFromEntry(entry, feed, now, MAX_AGE_DAYS)
    if (!drafted.ok) {
      report.skipped++
      continue
    }
    try {
      report[await file(payload, staff, drafted.value, now)]++
    } catch (error) {
      payload.logger.error({ err: error, feed: feed.key, url: drafted.value.url }, 'Could not file a news draft')
      report.ok = false
      report.error = 'Some items could not be filed; see the server log.'
    }
  }
  return report
}

/**
 * Reads every feed and files each new story as a draft with no summary, which Payload refuses to publish until staff
 * write one. Never publishes: the drafts are saved as drafts, by an author account. Feeds are fetched in parallel; one
 * that fails is reported and the rest carry on.
 */
export async function ingestNews(payload: Payload, { feeds = NEWS_FEEDS, fetchText = fetchFeedText, now = new Date() }: { feeds?: readonly NewsFeed[]; fetchText?: FetchText; now?: Date } = {}): Promise<IngestReport> {
  const staff = await ingestStaff(payload)
  const fetched = await Promise.all(
    feeds.map(async (feed) => {
      try {
        const text = await fetchText(feed.url)
        if (!/<(rss|feed|rdf:RDF)\b/i.test(text.slice(0, 4000))) throw new Error('Not an RSS or Atom feed')
        return { feed, entries: parseFeed(text) }
      } catch (error) {
        return { feed, error: error instanceof Error ? error.message : String(error) }
      }
    }),
  )
  const reports: FeedReport[] = []
  for (const result of fetched) {
    if ('error' in result) {
      payload.logger.warn({ feed: result.feed.key, error: result.error }, 'Could not read a news feed')
      reports.push({ feed: result.feed.key, ok: false, error: result.error, items: 0, filed: 0, known: 0, skipped: 0 })
      continue
    }
    reports.push(await ingestFeed(payload, staff, result.feed, result.entries, now))
  }
  return { at: instantOf(now), filed: reports.reduce((sum, report) => sum + report.filed, 0), feeds: reports }
}
