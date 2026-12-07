import { ANALYTICS_EVENTS, withUtm, type LocalDate, type Reading } from '@erc/domain'
import React from 'react'

import './readings.css'

// A LocalDate is a calendar fact, so it is formatted at UTC midnight to keep the day from shifting.
const DAY = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })
const formatLocalDay = (date: LocalDate) => DAY.format(new Date(`${date}T00:00:00Z`))

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '')

/** The address a card sends the reader to, tagged so the publisher can see the visit came from ERC. */
export const readingHref = (reading: Pick<Reading, 'id' | 'url'>) => withUtm(reading.url, { medium: 'reading', campaign: 'learn', content: String(reading.id) })

/**
 * Link cards for articles on other sites. Each shows our title and summary and sends the reader to the original,
 * which is how we credit it: we never republish the article, so the link out is the canonical reference.
 */
export function ReadingList({ readings, headingLevel = 'h3' }: { readings: readonly Reading[]; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel
  return (
    <ol className="reading-list">
      {readings.map((reading) => {
        const host = hostOf(reading.url)
        return (
          <li key={reading.id} className="reading-card">
            <p className="eyebrow">{reading.sourceName}</p>
            <Heading>
              <a
                href={readingHref(reading)}
                rel="noopener"
                data-umami-event={ANALYTICS_EVENTS.outbound}
                data-umami-event-kind="reading"
                data-umami-event-source={reading.sourceName}
                data-umami-event-id={reading.id}
              >
                {reading.title}
                <span className="reading-sr">{`, on ${host}`}</span>
              </a>
            </Heading>
            <p className="reading-summary">{reading.summary}</p>
            {reading.medical ? <p className="reading-medical">General information only. Check with your coach or doctor.</p> : null}
            <p className="byline reading-meta">
              {reading.publishedOn ? <time dateTime={reading.publishedOn}>{formatLocalDay(reading.publishedOn)}</time> : null}
              <span className="reading-host" aria-hidden="true">
                {host}
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M4 2h6v6M10 2 2.5 9.5" />
                </svg>
              </span>
            </p>
          </li>
        )
      })}
    </ol>
  )
}
