import { describe, expect, it } from 'vitest'

import {
  draftFromEntry,
  feedSlug,
  freshNewsSince,
  isFeedTitle,
  isFreshNews,
  isGoogleNewsUrl,
  NEWS_COMMENT_MAX,
  newsCategoryLabel,
  normaliseSourceUrl,
  parseFeed,
  parseNewsCategory,
  parseNewsComment,
  parseNewsLike,
  parseNewsRef,
  parseSlug,
  type FeedEntry,
  type Instant,
  type LocalDate,
  type NewsFeed,
} from './index'

const day = (date: string) => date as LocalDate

describe('news categories', () => {
  it('reads a known category and nothing else', () => {
    expect(parseNewsCategory('gear')).toBe('gear')
    expect(parseNewsCategory(['official', 'gear'])).toBe('official')
    expect(parseNewsCategory('cricket')).toBeNull()
    expect(parseNewsCategory(undefined)).toBeNull()
  })

  it('labels official notices in words', () => {
    expect(newsCategoryLabel('official')).toBe('Official notices')
  })
})

describe('fresh news for the home strip', () => {
  it('counts today and yesterday in the club time zone, and nothing older or dated ahead', () => {
    const today = day('2026-12-07')
    expect(freshNewsSince(today)).toBe('2026-12-06')
    expect([isFreshNews(day('2026-12-07'), today), isFreshNews(day('2026-12-06'), today)]).toEqual([true, true])
    expect([isFreshNews(day('2026-12-05'), today), isFreshNews(day('2026-12-08'), today)]).toEqual([false, false])
  })

  it('crosses a month and a year end', () => {
    expect(freshNewsSince(day('2027-01-01'))).toBe('2026-12-31')
  })
})

describe('likes and comments', () => {
  it('reads the like the member wants, so a repeated form cannot flip it', () => {
    expect(parseNewsLike({ news: '12', liked: 'true' })).toEqual({ ok: true, value: { news: 12, liked: true } })
    expect(parseNewsLike({ news: 12, liked: false })).toEqual({ ok: true, value: { news: 12, liked: false } })
    expect(parseNewsLike({ news: '12', liked: 'toggle' }).ok).toBe(false)
  })

  it.each(['0', '-3', '1.5', 'twelve', ''])('refuses a news id of %j', (news) => {
    expect(parseNewsRef({ news }).ok).toBe(false)
  })

  it('reads a comment, keeping paragraphs and dropping anything else sent', () => {
    expect(parseNewsComment({ news: '4', text: ' Great   run.\r\n\r\n\r\nWell done. ', member: 9, moderation: { state: 'approved' } })).toEqual({
      ok: true,
      value: { news: 4, text: 'Great run.\n\nWell done.' },
    })
  })

  it('refuses an empty or overlong comment', () => {
    expect(parseNewsComment({ news: '4', text: '   ' })).toEqual({ ok: false, error: { text: 'Enter your comment.' } })
    expect(parseNewsComment({ news: '4', text: 'x'.repeat(NEWS_COMMENT_MAX + 1) }).ok).toBe(false)
  })
})

const googleItem = `<item><title>Club runners log 100th Sunday ride &amp; run - www.example.gov.in</title>
<link>https://news.google.com/rss/articles/CBMiABC?oc=5</link><guid isPermaLink="false">CBMiABC</guid>
<pubDate>Sat, 28 Nov 2026 14:20:00 GMT</pubDate>
<description>&lt;a href="https://news.google.com/rss/articles/CBMiABC?oc=5"&gt;Club runners log 100th Sunday ride&lt;/a&gt;&amp;nbsp;&lt;font&gt;www.example.gov.in&lt;/font&gt;</description>
<source url="https://www.example.gov.in">www.example.gov.in</source></item>`

const cdataItem = `<item><title><![CDATA[Ten things about a track final]]></title>
<description><![CDATA[<p>A short <b>teaser</b> line</p>]]></description>
<link><![CDATA[https://www.example.com/sport/athletics/track-final/article1.ece]]></link>
<pubDate><![CDATA[Sat, 05 Dec 2026 19:46:29 +0530]]></pubDate></item>`

describe('parseFeed', () => {
  it('reads RSS items from Google News and from a newspaper, with CDATA, entities and markup removed', () => {
    const entries = parseFeed(`<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>${googleItem}${cdataItem}</channel></rss>`)
    expect(entries).toEqual([
      {
        title: 'Club runners log 100th Sunday ride & run - www.example.gov.in',
        link: 'https://news.google.com/rss/articles/CBMiABC?oc=5',
        description: 'Club runners log 100th Sunday ride www.example.gov.in',
        publishedAt: '2026-11-28T14:20:00.000Z',
        sourceName: 'www.example.gov.in',
      },
      {
        title: 'Ten things about a track final',
        link: 'https://www.example.com/sport/athletics/track-final/article1.ece',
        description: 'A short teaser line',
        publishedAt: '2026-12-05T14:16:29.000Z',
        sourceName: null,
      },
    ])
  })

  it('reads Atom entries, taking the alternate link and not the self link', () => {
    const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><link rel="self" href="https://example.org/feed"/>
      <entry><title type="html">New trainer &#8217;s first look</title><link rel="self" href="https://example.org/api/1"/>
      <link rel="alternate" href="https://example.org/posts/new-trainer?utm_source=rss&amp;id=4"/><updated>2026-12-01T08:00:00Z</updated>
      <summary>Light &lt;em&gt;and&lt;/em&gt; quick</summary></entry></feed>`
    expect(parseFeed(atom)).toEqual([
      { title: 'New trainer ’s first look', link: 'https://example.org/posts/new-trainer?utm_source=rss&id=4', description: 'Light and quick', publishedAt: '2026-12-01T08:00:00.000Z', sourceName: null },
    ])
  })

  it('skips items with no title or link, and survives a page that is not a feed', () => {
    expect(parseFeed('<rss><channel><item><title>No link</title></item><item><link>https://example.org/a</link></item></channel></rss>')).toEqual([])
    expect(parseFeed('<!DOCTYPE html><html><body>Not found</body></html>')).toEqual([])
  })
})

describe('normaliseSourceUrl', () => {
  it('files a story under one https address without tracking or fragments', () => {
    expect(normaliseSourceUrl('http://Example.org/story?utm_source=x&id=3&fbclid=abc#top')).toBe('https://example.org/story?id=3')
    expect(normaliseSourceUrl('https://example.org')).toBe('https://example.org/')
    expect(normaliseSourceUrl('https://example.org/a?utm_medium=rss')).toBe('https://example.org/a')
  })

  it.each(['javascript:alert(1)', 'ftp://example.org/a', '/relative/path', 'https://localhost/a', 'not a url'])('refuses %j', (raw) => {
    expect(normaliseSourceUrl(raw)).toBeNull()
  })

  it('knows a Google News redirect', () => {
    expect(isGoogleNewsUrl('https://news.google.com/rss/articles/CBMi?oc=5')).toBe(true)
    expect(isGoogleNewsUrl('https://www.thehindu.com/news.google.com')).toBe(false)
  })
})

const feed: NewsFeed = { key: 'google-fit-india', name: 'Google News: Fit India', url: 'https://news.google.com/rss/search?q=x', category: 'official', match: /cycle|ride|run/i }
const now = new Date('2026-12-07T06:00:00Z')
const entry = (over: Partial<FeedEntry> = {}): FeedEntry => ({
  title: 'Club runners log 100th Sunday ride - www.example.gov.in',
  link: 'https://news.google.com/rss/articles/CBMiABC?oc=5',
  description: '',
  publishedAt: '2026-12-06T20:00:00.000Z' as Instant,
  sourceName: 'www.example.gov.in',
  ...over,
})

describe('draftFromEntry', () => {
  it('makes a draft dated in IST, with the publisher taken off the title and the feed category', () => {
    const drafted = draftFromEntry(entry(), feed, now, 3)
    expect(drafted).toEqual({
      ok: true,
      value: {
        url: 'https://news.google.com/rss/articles/CBMiABC?oc=5',
        headline: 'Club runners log 100th Sunday ride',
        originalTitle: 'Club runners log 100th Sunday ride',
        slug: expect.stringMatching(/^club-runners-log-100th-sunday-ride-[0-9a-z]+$/),
        sourceName: 'example.gov.in',
        publishedOn: '2026-12-07',
        category: 'official',
        feed: 'google-fit-india',
      },
    })
  })

  it('names a publisher Google gives as an address by its host', () => {
    const drafted = draftFromEntry(entry({ sourceName: 'https://trailrunning.example.com/', title: 'Club runners log 100th Sunday ride' }), feed, now, 3)
    expect(drafted.ok && drafted.value.sourceName).toBe('trailrunning.example.com')
  })

  it('dates an undated item today and names the feed when the item names no publisher', () => {
    const drafted = draftFromEntry(entry({ publishedAt: null, sourceName: null }), feed, now, 3)
    expect(drafted.ok && [drafted.value.publishedOn, drafted.value.sourceName]).toEqual(['2026-12-07', 'Google News: Fit India'])
  })

  it('skips an item that does not match the feed filter, is too old, or has no usable link', () => {
    expect(draftFromEntry(entry({ title: 'Cricket scores', description: 'Test match' }), feed, now, 3)).toEqual({ ok: false, error: 'no_match' })
    expect(draftFromEntry(entry({ publishedAt: '2026-12-01T00:00:00.000Z' as Instant }), feed, now, 3)).toEqual({ ok: false, error: 'too_old' })
    expect(draftFromEntry(entry({ link: 'javascript:void(0)' }), feed, now, 3)).toEqual({ ok: false, error: 'no_link' })
  })

  it('cuts a long title to the headline limit at a word boundary but keeps the original in full', () => {
    const long = `${'Marathon '.repeat(20)}finish`
    const { match: _match, ...unfiltered } = feed
    const drafted = draftFromEntry(entry({ title: long, sourceName: null }), unfiltered, now, 3)
    if (!drafted.ok) throw new Error('expected a draft')
    expect(Array.from(drafted.value.headline).length).toBeLessThanOrEqual(120)
    expect(drafted.value.headline.endsWith('Marathon...')).toBe(true)
    expect(drafted.value.originalTitle).toBe(long)
  })
})

describe('feed slugs and headlines', () => {
  it('makes a valid slug even from a title with no Latin letters, and differs by address', () => {
    const a = feedSlug('खेलो इंडिया', 'https://example.org/a')
    expect(parseSlug(a).ok).toBe(true)
    expect(a.startsWith('news-')).toBe(true)
    expect(feedSlug('Same title', 'https://example.org/a')).not.toBe(feedSlug('Same title', 'https://example.org/b'))
  })

  it('caps the words of a slug at a word boundary', () => {
    const slug = feedSlug('A very long headline about a marathon in a city with many many runners taking part', 'https://example.org/a')
    expect(parseSlug(slug).ok).toBe(true)
    expect(slug.length).toBeLessThanOrEqual(60 + 8)
  })

  it('treats the feed title, or a cut of it, as not yet rewritten', () => {
    expect(isFeedTitle('Club runners log 100th Sunday ride', 'Club runners log 100th Sunday ride')).toBe(true)
    expect(isFeedTitle('club runners  log 100th...', 'Club runners log 100th Sunday ride')).toBe(true)
    expect(isFeedTitle('Fit India marks its 100th Sundays on Cycle', 'Club runners log 100th Sunday ride')).toBe(false)
  })
})
