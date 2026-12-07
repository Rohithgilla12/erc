/**
 * Files new stories from the feeds in `src/content/news-feeds.ts` as drafts, as the production cron does through
 * `POST /api/v1/news/ingest`: `pnpm payload run src/scripts/ingest-news.ts`. Nothing is published; each draft waits
 * for staff to write the headline and summary in the club's words. Safe to run again: a story is filed once.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { ingestNews } from '@/content/news-ingest'

const payload = await getPayload({ config })
const report = await ingestNews(payload)
for (const feed of report.feeds) {
  console.log(`${feed.ok ? 'ok    ' : 'FAILED'} ${feed.feed}: ${feed.items} items, ${feed.filed} filed, ${feed.known} already known, ${feed.skipped} skipped${feed.error ? ` (${feed.error})` : ''}`)
}
console.log(`Filed ${report.filed} drafts`)
process.exit(report.feeds.every((feed) => feed.ok) ? 0 : 1)
