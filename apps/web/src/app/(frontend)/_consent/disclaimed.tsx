import type { ConsentContentKind } from '@erc/domain'
import React from 'react'

import { disclaimerAccepted } from '@/content/consent'

import { ConsentGate } from './consent-gate'

import './consent.css'

/**
 * Wraps a page that gives health or training advice. A reader who has accepted the current disclaimer gets the page
 * as it is, with no gate in the HTML, so nothing flashes; anyone else gets it behind the gate.
 */
export async function Disclaimed({
  kind,
  slug,
  title,
  searchParams,
  children,
}: {
  kind: ConsentContentKind
  slug: string
  title: string
  searchParams: Promise<Record<string, string | string[] | undefined>>
  children: React.ReactNode
}) {
  if (await disclaimerAccepted()) return children
  const unticked = (await searchParams).disclaimer === 'unticked'
  return (
    <ConsentGate kind={kind} slug={slug} title={title} unticked={unticked}>
      {children}
    </ConsentGate>
  )
}
