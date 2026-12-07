import type { Topic } from './content'
import type { HttpsUrl, Id, LocalDate, Slug } from './primitives'
import { parseSlug } from './primitives'

/** Who published a reading, in the order the filters list them. */
export const READING_SOURCE_KINDS = [
  { key: 'platform', label: 'Platforms and brands' },
  { key: 'nutrition', label: 'Nutrition companies' },
  { key: 'coach', label: 'Coaches and influencers' },
  { key: 'publication', label: 'Publications' },
] as const

export type ReadingSourceKind = (typeof READING_SOURCE_KINDS)[number]['key']

export const parseReadingSourceKind = (raw: string): ReadingSourceKind | null =>
  READING_SOURCE_KINDS.find((kind) => kind.key === raw)?.key ?? null

export const readingSourceKindLabel = (key: ReadingSourceKind): string =>
  READING_SOURCE_KINDS.find((kind) => kind.key === key)?.label ?? key

/**
 * An article on another site, shown as a card in the club's own words that links to the original. We never republish
 * the article, so the link out is the canonical reference to it.
 */
export type Reading = {
  id: Id<'readings'>
  title: string
  summary: string
  url: HttpsUrl
  sourceName: string
  sourceKind: ReadingSourceKind
  topics: readonly Topic[]
  publishedOn: LocalDate | null
  /** Health, injury, or nutrition content, which carries a "check with your coach or doctor" note. */
  medical: boolean
}

export type ReadingFilter = { topic: Slug | null; kind: ReadingSourceKind | null }

export const NO_READING_FILTER: ReadingFilter = { topic: null, kind: null }

export const READINGS_PATH = '/learn/reading'

type RawParam = string | readonly string[] | undefined

const first = (raw: RawParam) => (typeof raw === 'string' ? raw : raw?.[0])

/**
 * `?topic=` and `?kind=` as the reading list takes them. A missing value is no filter; a value that cannot be one is
 * an error, so the page answers 404 rather than quietly showing everything. Whether a topic exists is the caller's
 * check.
 */
export const parseReadingFilter = (params: { topic?: RawParam; kind?: RawParam }): ReadingFilter | null => {
  const rawTopic = first(params.topic)
  const rawKind = first(params.kind)
  const topic = rawTopic === undefined ? null : parseSlug(rawTopic)
  const kind = rawKind === undefined ? null : parseReadingSourceKind(rawKind)
  if ((topic && !topic.ok) || (rawKind !== undefined && kind === null)) return null
  return { topic: topic?.ok ? topic.value : null, kind }
}

export const readingsHref = (filter: ReadingFilter, page = 1): string => {
  const params = [
    ...(filter.topic ? [`topic=${filter.topic}`] : []),
    ...(filter.kind ? [`kind=${filter.kind}`] : []),
    ...(page > 1 ? [`page=${page}`] : []),
  ]
  return params.length === 0 ? READINGS_PATH : `${READINGS_PATH}?${params.join('&')}`
}

export const matchesReading = (reading: Pick<Reading, 'sourceKind' | 'topics'>, filter: ReadingFilter): boolean =>
  (filter.kind === null || reading.sourceKind === filter.kind) &&
  (filter.topic === null || reading.topics.some((topic) => topic.slug === filter.topic))

export type ReadingFacets = { topics: ReadonlyMap<Slug, number>; kinds: ReadonlyMap<ReadingSourceKind, number> }

/**
 * How many readings each filter choice would show, given the other filter as it is, so a reader never picks a
 * combination with nothing in it.
 */
export const readingFacets = (readings: readonly Pick<Reading, 'sourceKind' | 'topics'>[], filter: ReadingFilter): ReadingFacets => {
  const topics = new Map<Slug, number>()
  const kinds = new Map<ReadingSourceKind, number>()
  for (const reading of readings) {
    if (matchesReading(reading, { ...filter, topic: null })) {
      for (const topic of reading.topics) topics.set(topic.slug, (topics.get(topic.slug) ?? 0) + 1)
    }
    if (matchesReading(reading, { ...filter, kind: null })) kinds.set(reading.sourceKind, (kinds.get(reading.sourceKind) ?? 0) + 1)
  }
  return { topics, kinds }
}
