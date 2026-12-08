import { consentSubjectPath, CONSENT_CONTENT_KINDS, parseSlug } from '@erc/domain'
import type { Metadata } from 'next'
import React from 'react'

import { DeclinedMessage } from '../../_consent/declined-message'

import '../../_consent/consent.css'

export const metadata: Metadata = {
  title: 'Not shown',
  robots: { index: false, follow: true },
}

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

/** Where No thanks leads without JavaScript. The page it came from is offered again only if it names real content. */
export default async function DeclinedPage({ searchParams }: Props) {
  const { kind, slug } = await searchParams
  const parsedKind = CONSENT_CONTENT_KINDS.find((candidate) => candidate === kind)
  const parsedSlug = typeof slug === 'string' ? parseSlug(slug) : null
  const back = parsedKind && parsedSlug?.ok ? consentSubjectPath({ kind: parsedKind, slug: parsedSlug.value }) : null

  return (
    <div className="page">
      <section className="preface-page" aria-labelledby="declined-heading">
        <DeclinedMessage headingId="declined-heading" as="h1" />
        {back ? (
          <p>
            Changed your mind? <a href={`${back}#read-first`}>Go back and read the disclaimer again</a>.
          </p>
        ) : null}
      </section>
    </div>
  )
}
