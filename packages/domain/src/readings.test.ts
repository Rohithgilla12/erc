import { describe, expect, it } from 'vitest'

import {
  NO_READING_FILTER,
  parseReadingFilter,
  parseReadingSourceKind,
  READING_SOURCE_KINDS,
  readingFacets,
  readingsHref,
  matchesReading,
  type Reading,
  type Slug,
  type Topic,
} from './index'

const topic = (slug: string) => ({ slug: slug as Slug }) as Topic
const reading = (sourceKind: Reading['sourceKind'], ...topics: string[]) => ({ sourceKind, topics: topics.map(topic) })

describe('READING_SOURCE_KINDS', () => {
  it('parses each key and nothing else', () => {
    for (const { key } of READING_SOURCE_KINDS) expect(parseReadingSourceKind(key)).toBe(key)
    expect(parseReadingSourceKind('influencer')).toBeNull()
  })
})

describe('parseReadingFilter', () => {
  it('reads no parameters as no filter', () => {
    expect(parseReadingFilter({})).toEqual(NO_READING_FILTER)
  })

  it('reads a topic slug and a kind, taking the first of repeated values', () => {
    expect(parseReadingFilter({ topic: 'shoes-and-kit', kind: ['coach', 'platform'] })).toEqual({ topic: 'shoes-and-kit', kind: 'coach' })
  })

  it('refuses a value that cannot be a filter', () => {
    expect(parseReadingFilter({ kind: 'blogs' })).toBeNull()
    expect(parseReadingFilter({ topic: 'Not A Slug' })).toBeNull()
    expect(parseReadingFilter({ kind: '' })).toBeNull()
  })
})

describe('readingsHref', () => {
  it('builds the list address with only the parts in use', () => {
    expect(readingsHref(NO_READING_FILTER)).toBe('/learn/reading')
    expect(readingsHref({ topic: 'shoes-and-kit' as Slug, kind: null })).toBe('/learn/reading?topic=shoes-and-kit')
    expect(readingsHref({ topic: 'shoes-and-kit' as Slug, kind: 'coach' }, 2)).toBe('/learn/reading?topic=shoes-and-kit&kind=coach&page=2')
    expect(readingsHref({ topic: null, kind: 'nutrition' }, 1)).toBe('/learn/reading?kind=nutrition')
  })

  it('round-trips through parseReadingFilter', () => {
    const filter = { topic: 'heart-rate-zone-2-and-maf' as Slug, kind: 'platform' as const }
    const query = Object.fromEntries((readingsHref(filter).split('?')[1] ?? '').split('&').map((pair) => pair.split('=')))
    expect(parseReadingFilter(query)).toEqual(filter)
  })
})

describe('matchesReading and readingFacets', () => {
  const readings = [reading('platform', 'a'), reading('platform', 'a', 'b'), reading('nutrition', 'b'), reading('coach')]

  it('matches on both filters together', () => {
    expect(readings.filter((r) => matchesReading(r, NO_READING_FILTER))).toHaveLength(4)
    expect(readings.filter((r) => matchesReading(r, { topic: 'b' as Slug, kind: null }))).toHaveLength(2)
    expect(readings.filter((r) => matchesReading(r, { topic: 'b' as Slug, kind: 'platform' }))).toHaveLength(1)
  })

  it('counts each choice against the other filter as it stands', () => {
    const all = readingFacets(readings, NO_READING_FILTER)
    expect(Object.fromEntries(all.topics)).toEqual({ a: 2, b: 2 })
    expect(Object.fromEntries(all.kinds)).toEqual({ platform: 2, nutrition: 1, coach: 1 })

    const narrowed = readingFacets(readings, { topic: 'b' as Slug, kind: 'nutrition' })
    expect(Object.fromEntries(narrowed.topics)).toEqual({ b: 1 })
    expect(Object.fromEntries(narrowed.kinds)).toEqual({ platform: 1, nutrition: 1 })
  })
})
