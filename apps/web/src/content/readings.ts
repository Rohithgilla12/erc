import config from '@payload-config'
import {
  matchesReading,
  parseLocalDate,
  parseReadingSourceKind,
  type HttpsUrl,
  type Id,
  type ListPage,
  type Reading,
  type ReadingFilter,
  type Topic,
} from '@erc/domain'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { collectionTag } from '@/cms/revalidate'
import type { Reading as ReadingDoc } from '@/payload-types'

import { listTopics } from './learn'
import { fail, nonEmpty, parsing, type Logger } from './published'

export const READINGS_PER_PAGE = 24
export const READINGS_PREVIEW = 6

/** A reading as stored. Its topics stay ids until `listReadings` joins them to the published topics. */
type StoredReading = Omit<Reading, 'topics'> & { topicIds: readonly number[] }

const httpsUrl = (value: string | null | undefined, field: string): HttpsUrl => {
  try {
    if (value && new URL(value).protocol === 'https:') return value as HttpsUrl
  } catch {
    // An unparseable URL fails the same way as a non-https one.
  }
  return fail(field)
}

const parseReadingDoc = (doc: ReadingDoc) =>
  parsing((): StoredReading => {
    const publishedOn = doc.publishedOn ? parseLocalDate(doc.publishedOn) : null
    return {
      id: doc.id as Id<'readings'>,
      title: nonEmpty(doc.title, 'title'),
      summary: nonEmpty(doc.summary, 'summary'),
      url: httpsUrl(doc.url, 'url'),
      sourceName: nonEmpty(doc.sourceName, 'sourceName'),
      sourceKind: parseReadingSourceKind(doc.sourceKind) ?? fail('sourceKind'),
      topicIds: (doc.topics ?? []).map((topic) => (typeof topic === 'object' ? topic.id : topic)),
      publishedOn: publishedOn === null ? null : publishedOn.ok ? publishedOn.value : fail('publishedOn'),
      medical: doc.medical ?? false,
    }
  })

const parseAll = (docs: readonly ReadingDoc[], logger: Logger) =>
  docs.flatMap((doc) => {
    const parsed = parseReadingDoc(doc)
    if (parsed.ok) return [parsed.value]
    logger.error({ reading: doc.id, field: parsed.error }, 'Skipping a reading that does not parse')
    return []
  })

/** Uncached; pages call `listReadings`. Newest addition first, the order staff added them in. */
export async function queryReadings(payload: Payload): Promise<StoredReading[]> {
  const { docs } = await payload.find({ collection: 'readings', overrideAccess: false, draft: false, depth: 0, pagination: false, sort: ['-createdAt', '-id'] })
  return parseAll(docs, payload.logger)
}

// The list is curated by hand and stays small, so it is read whole and filtered in memory: one cache entry serves every
// filter, page, and preview.
const readAll = unstable_cache(async () => queryReadings(await getPayload({ config })), ['readings:all'], {
  tags: [collectionTag('readings')],
  revalidate: 3600,
})

/** Every published reading, newest first, with the topics a reader can see. */
export const listReadings = cache(async (): Promise<Reading[]> => {
  const [stored, topics] = await Promise.all([readAll(), listTopics()])
  const byId = new Map<number, Topic>(topics.map((topic) => [topic.id, topic]))
  return stored.map(({ topicIds, ...reading }) => ({ ...reading, topics: topicIds.flatMap((id) => byId.get(id) ?? []) }))
})

/** Readings that match the filter, newest first. A page past the end gives the last page. */
export const findReadings = async (filter: ReadingFilter, page: number): Promise<ListPage<Reading>> => {
  const matching = (await listReadings()).filter((reading) => matchesReading(reading, filter))
  const totalPages = Math.max(1, Math.ceil(matching.length / READINGS_PER_PAGE))
  const last = Math.min(page, totalPages)
  return { items: matching.slice((last - 1) * READINGS_PER_PAGE, last * READINGS_PER_PAGE), total: matching.length, page: last, totalPages }
}
