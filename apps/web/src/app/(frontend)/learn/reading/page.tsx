import {
  ANALYTICS_EVENTS,
  NO_READING_FILTER,
  parseListPage,
  parseReadingFilter,
  READING_SOURCE_KINDS,
  readingFacets,
  readingSourceKindLabel,
  readingsHref,
  READINGS_PATH,
  type ReadingFilter,
} from '@erc/domain'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { getTopic, listTopics } from '@/content/learn'
import { findReadings, listReadings } from '@/content/readings'

import { Breadcrumbs, Pagination } from '../_components/lists'
import { ReadingList } from '../_components/readings'
import { collectionPage, JsonLd } from '../../structured-data'

import '../_components/learn.css'

type Param = string | string[] | undefined
type Props = { searchParams: Promise<{ topic?: Param; kind?: Param; page?: Param }> }

const TITLE = 'Reading from around the web'
const description =
  'Articles we rate from training platforms, nutrition companies, coaches, and running publications. Each card is our summary; the link takes you to the original.'

/** A filter that cannot exist, such as an unknown topic, is a 404 rather than a quiet fallback to everything. */
const readView = async (searchParams: Props['searchParams']) => {
  const params = await searchParams
  const filter = parseReadingFilter(params)
  if (!filter) notFound()
  const topic = filter.topic ? await getTopic(filter.topic) : null
  if (filter.topic && !topic) notFound()
  return { filter, topic, page: parseListPage(params.page) }
}

const headingOf = (topic: { title: string } | null, filter: ReadingFilter) =>
  [topic?.title, filter.kind ? readingSourceKindLabel(filter.kind) : null].filter(Boolean).join(', ')

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { filter, topic, page } = await readView(searchParams)
  const narrowed = headingOf(topic, filter)
  const title = [narrowed ? `${TITLE}: ${narrowed}` : TITLE, page > 1 ? `page ${page}` : null].filter(Boolean).join(', ')
  return { title, description, alternates: { canonical: readingsHref(filter, page) } }
}

export default async function ReadingPage({ searchParams }: Props) {
  const { filter, topic, page } = await readView(searchParams)
  const [all, readings, topics] = await Promise.all([listReadings(), findReadings(filter, page), listTopics()])
  // Temporary, because the page can exist again once more readings are published.
  if (readings.page !== page) redirect(readingsHref(filter, readings.page))
  const facets = readingFacets(all, filter)
  const narrowed = headingOf(topic, filter)
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Learn', path: '/learn' },
    { name: TITLE, path: READINGS_PATH },
  ]
  const topicChoices = topics.filter((choice) => (facets.topics.get(choice.slug) ?? 0) > 0 || choice.slug === filter.topic)
  const kindChoices = READING_SOURCE_KINDS.filter(({ key }) => (facets.kinds.get(key) ?? 0) > 0 || key === filter.kind)

  return (
    <div className="page learn">
      <JsonLd data={collectionPage({ name: narrowed ? `${TITLE}: ${narrowed}` : TITLE, description, path: readingsHref(filter, page), crumbs })} />
      <header className="learn-head">
        <Breadcrumbs crumbs={crumbs} />
        <h1>{TITLE}</h1>
        <p className="lede">{description}</p>
        <p>We never copy these articles. Reading them on the publisher&rsquo;s own site credits the people who wrote them.</p>
      </header>

      {all.length > 0 ? (
        <div className="reading-filters">
          <FilterGroup label="Topic">
            <FilterPill href={readingsHref({ ...filter, topic: null })} selected={filter.topic === null} detail={{ topic: 'all' }}>
              All topics
            </FilterPill>
            {topicChoices.map((choice) => (
              <FilterPill
                key={choice.slug}
                href={readingsHref({ ...filter, topic: choice.slug })}
                selected={filter.topic === choice.slug}
                count={facets.topics.get(choice.slug) ?? 0}
                detail={{ topic: choice.slug }}
              >
                {choice.title}
              </FilterPill>
            ))}
          </FilterGroup>
          <FilterGroup label="Source">
            <FilterPill href={readingsHref({ ...filter, kind: null })} selected={filter.kind === null} detail={{ kind: 'all' }}>
              All sources
            </FilterPill>
            {kindChoices.map(({ key, label }) => (
              <FilterPill
                key={key}
                href={readingsHref({ ...filter, kind: key })}
                selected={filter.kind === key}
                count={facets.kinds.get(key) ?? 0}
                detail={{ kind: key }}
              >
                {label}
              </FilterPill>
            ))}
          </FilterGroup>
        </div>
      ) : null}

      <section aria-label={narrowed ? `Reading: ${narrowed}` : 'Reading'}>
        {readings.items.length === 0 ? (
          <p className="empty-note">
            {all.length === 0 ? (
              'No reading yet.'
            ) : (
              <>
                Nothing matches these filters. <a href={readingsHref(NO_READING_FILTER)}>See everything</a>.
              </>
            )}
          </p>
        ) : (
          <ReadingList readings={readings.items} headingLevel="h2" />
        )}
        <Pagination list={readings} href={readingsHref(filter)} />
      </section>
    </div>
  )
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <nav aria-label={label}>
      <h2 className="section-label">{label}</h2>
      <ul className="link-list">{children}</ul>
    </nav>
  )
}

function FilterPill({
  href,
  selected,
  count,
  detail,
  children,
}: {
  href: string
  selected: boolean
  count?: number
  detail: { topic?: string; kind?: string }
  children: React.ReactNode
}) {
  return (
    <li>
      <a
        className="pill"
        href={href}
        aria-current={selected ? 'true' : undefined}
        rel={href.includes('?') ? 'nofollow' : undefined}
        data-umami-event={ANALYTICS_EVENTS.filter}
        data-umami-event-page="reading"
        {...(detail.topic ? { 'data-umami-event-topic': detail.topic } : {})}
        {...(detail.kind ? { 'data-umami-event-kind': detail.kind } : {})}
      >
        {children}
        {count === undefined ? null : <span className="count">{count}</span>}
      </a>
    </li>
  )
}
