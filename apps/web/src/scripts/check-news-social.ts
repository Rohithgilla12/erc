/**
 * Proves news likes, moderated comments, the home strip's window, and the feed ingest against a migrated database:
 * `pnpm payload run src/scripts/check-news-social.ts`. Needs no running site and no network: the feed is a local
 * string. Everything it writes is removed.
 */
import config from '@payload-config'
import { freshNewsSince, NEWS_COMMENTS_PER_HOUR, type Id, type LocalDate, type MemberId, type NewsFeed } from '@erc/domain'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import { POST as ingestRoute } from '@/app/api/v1/news/ingest/route'
import { queryFreshNews, queryNewsComments } from '@/content/news'
import { INGEST_STAFF_EMAIL, ingestNews, type FetchText } from '@/content/news-ingest'
import { run, type Caller } from '@/members/run'
import { issueSession, resolveSession } from '@/members/session'

const payload = await getPayload({ config })
const db = payload.db.drizzle
const runId = Date.now()
const failures: string[] = []

const expect = (label: string, actual: unknown, wanted: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(wanted)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${JSON.stringify(actual)}`)
  if (!ok) failures.push(label)
}

const rows = async <T>(query: ReturnType<typeof sql>) => (await db.execute(query)).rows as T[]

const editor = await payload.create({ collection: 'staff', data: { email: `news-check-${runId}@erc.invalid`, password: `pw-${runId}-check`, role: 'editor' } })
const asEditor = { user: { ...editor, collection: 'staff' as const }, overrideAccess: false, context: { skipRevalidation: true } }

const newsIds: number[] = []
const memberIds: MemberId[] = []
const feedKey = `check-${runId}`

async function newsItem(label: string, publishedOn: string, status: 'published' | 'draft' = 'published') {
  const doc = await payload.create({
    collection: 'news',
    ...asEditor,
    draft: status === 'draft',
    data: {
      headline: `Check item ${label} ${runId}`,
      slug: `news-check-${label}-${runId}`,
      summary: 'Written for the check.',
      category: 'running',
      sourceUrl: `https://example.com/news-check/${label}-${runId}`,
      sourceName: 'Example',
      publishedOn,
      _status: status,
    },
  })
  newsIds.push(doc.id)
  return doc
}

async function member(label: string): Promise<Caller & { kind: 'member' }> {
  const [row] = await rows<{ id: number }>(sql`INSERT INTO members (email, age_declared_at) VALUES (${`news-check-${label}-${runId}@erc.invalid`}, now()) RETURNING id`)
  const id = row!.id as MemberId
  memberIds.push(id)
  const session = await resolveSession(payload, (await issueSession(payload, id, 'bearer', 'Check')).token, 'bearer')
  if (!session) throw new Error('Session did not resolve')
  return { kind: 'member', session, sender: 'check' }
}

const anonymous: Caller = { kind: 'anonymous', carrier: 'bearer', sender: 'check', rejectedToken: false }
const codeOf = (reply: { ok: boolean; error?: { code: string } }) => (reply.ok ? 'ok' : reply.error!.code)

/** The fields Payload named when it refused a write, or "accepted". */
const refusedFields = async (write: () => Promise<unknown>) => {
  try {
    await write()
    return 'accepted'
  } catch (error) {
    return ((error as { data?: { errors?: { path: string }[] } }).data?.errors ?? []).map(({ path }) => path)
  }
}

async function likeCases(published: number, draft: number) {
  const asha = await member('asha')
  const ben = await member('ben')
  const like = (caller: Caller, news: number, liked: boolean) => run('likeNews', caller, { news: String(news), liked: String(liked) })
  const countOf = (reply: Awaited<ReturnType<typeof like>>) => (reply.ok ? reply.data.count : codeOf(reply))

  expect('a visitor who is not signed in cannot like', codeOf(await like(anonymous, published, true)), 'unauthenticated')
  expect('a member likes an item', countOf(await like(asha, published, true)), 1)
  expect('liking again still counts one like', countOf(await like(asha, published, true)), 1)
  expect('a second member adds a like', countOf(await like(ben, published, true)), 2)
  expect('taking a like back lowers the count', countOf(await like(asha, published, false)), 1)
  expect('taking it back twice changes nothing', countOf(await like(asha, published, false)), 1)
  expect('a draft cannot be liked', codeOf(await like(asha, draft, true)), 'not_found')
  expect('a like on a missing item is refused', codeOf(await like(asha, 2_000_000_000, true)), 'not_found')
  const stored = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM news_likes WHERE news_id = ${published}`)
  expect('one row per member per item', stored[0]?.n, 1)
  const activity = await run('myNewsActivity', ben, { news: String(published) })
  expect('a member sees their own like', activity.ok ? activity.data.liked : codeOf(activity), true)
  return { asha, ben }
}

async function commentCases(published: number, draft: number, asha: Caller & { kind: 'member' }, ben: Caller & { kind: 'member' }) {
  const comment = (caller: Caller, news: number, text: string) => run('commentOnNews', caller, { news: String(news), text })
  const decide = (id: number, decision: 'approve' | 'reject', reason?: string) =>
    payload.update({ collection: 'newsComments', id, ...asEditor, data: { moderationDecision: decision, ...(reason ? { rejectionReason: reason } : {}) } as never })
  const ashaText = `Great run, well done. ${runId}`

  expect('a visitor who is not signed in cannot comment', codeOf(await comment(anonymous, published, 'Hello')), 'unauthenticated')
  expect('an empty comment is refused', codeOf(await comment(asha, published, '   ')), 'invalid')
  expect('a comment over the limit is refused', codeOf(await comment(asha, published, 'x'.repeat(1001))), 'invalid')
  expect('a draft cannot be commented on', codeOf(await comment(asha, draft, 'Hello')), 'not_found')

  const written = await comment(asha, published, `  ${ashaText}  `)
  expect('a comment goes in waiting for review, trimmed', written.ok ? [written.data.moderation.state, written.data.text] : codeOf(written), ['submitted', ashaText])
  const ashaId = written.ok ? written.data.id : 0
  expect('it is not shown before review', (await queryNewsComments(payload, published as Id<'news'>)).length, 0)
  const anonymousRead = await payload.find({ collection: 'newsComments', overrideAccess: false, depth: 0, where: { news: { equals: published } } })
  expect('the API shows nobody a comment waiting for review', anonymousRead.docs.length, 0)
  const mine = await run('myNewsActivity', asha, { news: String(published) })
  expect('its writer sees it waiting', mine.ok ? mine.data.comments.map((item) => item.moderation.state) : codeOf(mine), ['submitted'])

  await decide(ashaId, 'approve')
  const shown = await queryNewsComments(payload, published as Id<'news'>)
  expect('once approved it shows under "ERC member"', shown.map((item) => [item.text, item.author.name]), [[ashaText, 'ERC member']])
  const approvedRead = await payload.find({ collection: 'newsComments', overrideAccess: false, depth: 0, where: { news: { equals: published } } })
  expect('the API shows it without its member', approvedRead.docs.map((doc) => ['member' in doc, doc.text]), [[false, ashaText]])

  const benText = `Buy cheap shoes here ${runId}`
  const benComment = await comment(ben, published, benText)
  const benId = benComment.ok ? benComment.data.id : 0
  await decide(benId, 'reject', 'Advertising is not allowed.')
  expect('a rejected comment stays hidden', (await queryNewsComments(payload, published as Id<'news'>)).map((item) => item.text), [ashaText])
  const benActivity = await run('myNewsActivity', ben, { news: String(published) })
  expect(
    'its writer sees why it was rejected',
    benActivity.ok ? benActivity.data.comments.map((item) => item.moderation) : codeOf(benActivity),
    [{ state: 'rejected', reason: 'Advertising is not allowed.' }],
  )

  const accepted: string[] = []
  for (let attempt = 0; attempt < NEWS_COMMENTS_PER_HOUR + 2; attempt++) accepted.push(codeOf(await comment(ben, published, `Comment ${attempt} ${runId}`)))
  expect(
    `a member can comment ${NEWS_COMMENTS_PER_HOUR} times an hour`,
    [accepted.filter((code) => code === 'ok').length + 1, accepted.at(-1)],
    [NEWS_COMMENTS_PER_HOUR, 'rate_limited'],
  )

  await payload.delete({ collection: 'members', id: asha.session.member, overrideAccess: true, context: { skipRevalidation: true } })
  const left = await rows<{ likes: number; comments: number }>(sql`
    SELECT (SELECT count(*)::int FROM news_likes WHERE member_id = ${asha.session.member}) AS likes,
           (SELECT count(*)::int FROM news_comments WHERE member_id = ${asha.session.member}) AS comments`)
  expect('erasing a member erases their likes and comments', left[0], { likes: 0, comments: 0 })
  expect('and their comment is no longer shown', (await queryNewsComments(payload, published as Id<'news'>)).length, 0)
}

async function freshCases() {
  // A window years ahead, so items already on the site cannot fill the strip's limit.
  const today = '2031-03-01' as LocalDate
  const since = freshNewsSince(today)
  expect('the window starts the day before', since, '2031-02-28')
  const todays = await newsItem('today', today)
  const yesterdays = await newsItem('yesterday', '2031-02-28')
  await newsItem('older', '2031-02-27')
  const hidden = await newsItem('hidden-draft', today, 'draft')
  const fresh: string[] = (await queryFreshNews(payload, since, today)).map((item) => item.slug)
  expect('the strip has today and yesterday, newest first', fresh, [todays.slug, yesterdays.slug])
  expect('and never a draft', fresh.includes(hidden.slug), false)
}

const feedText = (published: string) => {
  const hour = (back: number) => new Date(Date.now() - back * 3_600_000).toUTCString()
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>Check</title>
    <item><title>Riders finish a 300 km cycling tour in Kerala - Example Times</title><link>https://example.com/cycling-tour-${runId}?utm_source=rss&amp;utm_medium=feed</link><pubDate>${hour(1)}</pubDate></item>
    <item><title>State opens new cycling lanes in Pune - Daily Example</title><link>https://news.google.com/rss/articles/CBM${runId}?oc=5</link><pubDate>${hour(2)}</pubDate><source url="https://dailyexample.in">Daily Example</source></item>
    <item><title>An old cycling story</title><link>https://example.com/old-${runId}</link><pubDate>${hour(24 * 10)}</pubDate></item>
    <item><title>Cricket scores</title><link>https://example.com/cricket-${runId}</link><pubDate>${hour(1)}</pubDate></item>
    <item><title>Cycling story we already carry</title><link>${published}</link><pubDate>${hour(3)}</pubDate></item>
  </channel></rss>`
}

async function ingestCases(publishedUrl: string, publishedId: number) {
  const feed: NewsFeed = { key: feedKey, name: 'Check feed', url: 'https://check.invalid/feed.xml', category: 'cycling', match: /\bcycl/i }
  const down: NewsFeed = { ...feed, key: `${feedKey}-down`, url: 'https://check.invalid/down.xml' }
  const page: NewsFeed = { ...feed, key: `${feedKey}-page`, url: 'https://check.invalid/page.html' }
  const fetchText: FetchText = async (url) => {
    if (url === down.url) throw new Error('HTTP 503')
    if (url === page.url) return '<!doctype html><html><body>Not a feed</body></html>'
    return feedText(publishedUrl)
  }
  const ingest = () => ingestNews(payload, { feeds: [feed, down, page], fetchText })
  const counts = (report: Awaited<ReturnType<typeof ingest>>) => report.feeds.map(({ feed: key, ok, error, items, filed, known, skipped }) => [key.replace(feedKey, 'f'), ok, error ?? null, items, filed, known, skipped])

  const first = await ingest()
  expect('the first run files the two new stories and records the one already published', counts(first), [
    ['f', true, null, 5, 2, 1, 2],
    ['f-down', false, 'HTTP 503', 0, 0, 0, 0],
    ['f-page', false, 'Not an RSS or Atom feed', 0, 0, 0, 0],
  ])
  const filed = await rows<{ id: number; source_url: string; headline: string; summary: string; status: string; category: string; published_versions: number }>(sql`
    SELECT n.id, n.source_url, n.headline, coalesce(n.summary, '') AS summary, n._status AS status, n.category,
           (SELECT count(*)::int FROM _news_v v WHERE v.parent_id = n.id AND v.version__status = 'published') AS published_versions
    FROM news_feed_items f JOIN news n ON n.id = f.news_id
    WHERE f.feed = ${feedKey} ORDER BY n.source_url`)
  for (const row of filed) if (row.id !== publishedId) newsIds.push(row.id)
  const drafts = filed.filter((row) => row.id !== publishedId)
  expect(
    'every filed story is a draft with no summary that was never published',
    drafts.map((row) => [row.status, row.summary, row.category, row.published_versions]),
    [
      ['draft', '', 'cycling', 0],
      ['draft', '', 'cycling', 0],
    ],
  )
  const ingestRole = await rows<{ role: string }>(sql`SELECT role FROM staff WHERE email = ${INGEST_STAFF_EMAIL}`)
  expect('the ingest writes as an author, who could not publish', ingestRole[0]?.role, 'author')
  expect('tracking parameters are dropped from the address', drafts.map((row) => row.source_url).includes(`https://example.com/cycling-tour-${runId}`), true)
  expect(
    'a publisher the feed names is dropped from the headline, and a dash in any other title is kept',
    drafts.map((row) => row.headline).sort(),
    ['Riders finish a 300 km cycling tour in Kerala - Example Times', 'State opens new cycling lanes in Pune'],
  )
  expect('the story already on the site is linked, not filed again', filed.some((row) => row.id === publishedId), true)

  const second = await ingest()
  expect('a second run files nothing new', counts(second)[0], ['f', true, null, 5, 0, 3, 2])

  const google = drafts.find((row) => row.source_url.startsWith('https://news.google.com/'))!
  const tour = drafts.find((row) => row.source_url.startsWith('https://example.com/'))!
  const publish = (data: Record<string, unknown>) => () => payload.update({ collection: 'news', id: google.id, ...asEditor, data: { ...data, _status: 'published' } })
  expect('a filed draft cannot be published as filed: no summary, a Google link, the feed headline', await refusedFields(publish({})), ['headline', 'summary', 'sourceUrl'])
  expect('a summary alone is not enough', await refusedFields(publish({ summary: 'Our own words.' })), ['headline', 'sourceUrl'])
  expect(
    'nor under the feed headline',
    await refusedFields(publish({ summary: 'Our own words.', sourceUrl: `https://dailyexample.in/pune-lanes-${runId}` })),
    ['headline'],
  )
  expect(
    'with a summary, the publisher link, and a headline of our own it publishes',
    await refusedFields(publish({ summary: 'Our own words.', sourceUrl: `https://dailyexample.in/pune-lanes-${runId}`, headline: `Pune opens new cycling lanes ${runId}` })),
    'accepted',
  )

  await payload.delete({ collection: 'news', id: tour.id, overrideAccess: true, context: { skipRevalidation: true } })
  const third = await ingest()
  const refiled = await rows<{ n: number }>(sql`SELECT count(*)::int AS n FROM news WHERE source_url = ${tour.source_url}`)
  expect('a draft staff deleted is not filed again', [counts(third)[0]?.[4], refiled[0]?.n], [0, 0])
}

async function routeCases() {
  const call = (authorization?: string) =>
    ingestRoute(new Request('http://localhost/api/v1/news/ingest', { method: 'POST', headers: authorization ? { authorization } : {} })).then((response) => response.status)
  const saved = process.env.NEWS_INGEST_SECRET
  delete process.env.NEWS_INGEST_SECRET
  expect('with no secret set the route refuses everyone', await call('Bearer anything'), 401)
  process.env.NEWS_INGEST_SECRET = `check-${runId}`
  expect('it refuses a call without a token', await call(), 401)
  expect('and one with the wrong token', await call('Bearer wrong'), 401)
  if (saved === undefined) delete process.env.NEWS_INGEST_SECRET
  else process.env.NEWS_INGEST_SECRET = saved
}

try {
  const published = await newsItem('published', '2026-12-01')
  const draft = await newsItem('draft', '2026-12-01', 'draft')
  const { asha, ben } = await likeCases(published.id, draft.id)
  await commentCases(published.id, draft.id, asha, ben)
  await freshCases()
  await ingestCases(published.sourceUrl, published.id)
  await routeCases()
} finally {
  await db.execute(sql`DELETE FROM news_feed_items WHERE feed LIKE ${`${feedKey}%`}`)
  for (const id of newsIds) await payload.delete({ collection: 'news', id, overrideAccess: true, context: { skipRevalidation: true } }).catch(() => undefined)
  for (const id of memberIds) await payload.delete({ collection: 'members', id, overrideAccess: true, context: { skipRevalidation: true } }).catch(() => undefined)
  await payload.delete({ collection: 'staff', id: editor.id, overrideAccess: true })
}

console.log(failures.length === 0 ? 'All news checks passed' : `${failures.length} failed: ${failures.join('; ')}`)
process.exit(failures.length === 0 ? 0 : 1)
