import type { NewsFeed } from '@erc/domain'

/** A Google News search as RSS, in English for India. `when:Nd` keeps it to the last N days. */
const googleNews = (query: string) => `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-IN&gl=IN&ceid=IN:en`

const SPORT = /\b(athlet\w*|marathons?|running|runners?|cycling|cyclists?|fit india|khelo|sundays on cycle|race walk\w*|track and field|endurance|olympi\w*)\b/i
const CYCLING = /\b(cycling|cyclists?|bicycles?|velodrome|sundays on cycle)\b/i

/**
 * The feeds the news ingest reads, each checked on 2026-12-07 to return a live feed. To add one, add an entry here:
 * every item becomes a draft for staff, so a noisy feed costs triage time, not accuracy. `match` narrows a broad feed.
 * AFI (indianathletics.in) and SAI (sportsauthorityofindia.nic.in) publish no feed of their own, so Google News
 * searches stand in for them; staff replace each Google link with the publisher's address before publishing.
 */
export const NEWS_FEEDS: readonly NewsFeed[] = [
  {
    key: 'pib',
    name: 'Press Information Bureau',
    url: 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3',
    category: 'official',
    match: /\b(sports?|athlet\w*|marathons?|khelo|fit india|cycling|cyclists?|sports authority|olympi\w*)\b/i,
  },
  { key: 'google-afi', name: 'Google News: Athletics Federation of India', url: googleNews('"Athletics Federation of India" when:3d'), category: 'official' },
  { key: 'google-sai', name: 'Google News: Sports Authority of India', url: googleNews('"Sports Authority of India" when:3d'), category: 'official', match: SPORT },
  { key: 'google-fit-india', name: 'Google News: Fit India', url: googleNews('"Fit India" OR "Sundays on Cycle" when:3d'), category: 'official' },
  { key: 'google-running-india', name: 'Google News: running in India', url: googleNews('marathon OR "half marathon" OR ultramarathon India when:2d'), category: 'running' },
  { key: 'google-cycling-india', name: 'Google News: cycling in India', url: googleNews('cycling OR cyclist India when:2d'), category: 'cycling', match: CYCLING },
  { key: 'google-running-gear', name: 'Google News: running gear', url: googleNews('"running shoe" OR "running shoes" launch when:3d'), category: 'gear' },
  { key: 'the-hindu-athletics', name: 'The Hindu', url: 'https://www.thehindu.com/sport/athletics/feeder/default.rss', category: 'running' },
  {
    key: 'indian-express-sports',
    name: 'The Indian Express',
    url: 'https://indianexpress.com/section/sports/feed/',
    category: 'running',
    match: /\b(marathons?|half marathon|athlet\w*|cycling|cyclists?|ultra\w*|race walk\w*|running)\b/i,
  },
  { key: 'believe-in-the-run', name: 'Believe in the Run', url: 'https://believeintherun.com/feed/', category: 'gear' },
]
