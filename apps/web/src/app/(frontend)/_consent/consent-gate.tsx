'use client'

import { ANALYTICS_EVENTS, DISCLAIMER, type ConsentContentKind } from '@erc/domain'
import React, { useEffect, useRef, useState } from 'react'

import { DeclinedMessage } from './declined-message'

type Step = 'asking' | 'declined' | 'accepted'
type Problem = 'unticked' | 'failed'

const PROBLEMS: Record<Problem, string> = {
  unticked: 'Tick the box to accept the disclaimer, or choose No thanks.',
  failed: 'We could not save your answer. Check your connection and try again.',
}

const SUBJECT_LABELS: Record<ConsentContentKind, string> = { article: 'Article', plan: 'Training plan' }

/**
 * Covers the page until the reader accepts the disclaimer. The page itself is in the HTML underneath, inert and
 * blurred, so search engines index it while readers cannot use it. Without JavaScript the form posts to
 * `/disclaimer`, which sets the cookie and redirects back; with it, the same post opens the page in place.
 */
export function ConsentGate({
  kind,
  slug,
  title,
  unticked,
  children,
}: {
  kind: ConsentContentKind
  slug: string
  title: string
  unticked: boolean
  children: React.ReactNode
}) {
  const [step, setStep] = useState<Step>('asking')
  const [problem, setProblem] = useState<Problem | null>(unticked ? 'unticked' : null)
  const [saving, setSaving] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const declinedRef = useRef<HTMLHeadingElement>(null)
  const tickRef = useRef<HTMLInputElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (step === 'asking') (problem === 'unticked' ? tickRef : headingRef).current?.focus()
    if (step === 'declined') declinedRef.current?.focus()
    if (step === 'accepted') {
      const heading = contentRef.current?.querySelector('h1')
      if (heading) {
        heading.tabIndex = -1
        heading.focus()
      }
    }
    // Focus follows the step only; a new problem announces itself through role="alert".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const accept = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!tickRef.current?.checked) {
      setProblem('unticked')
      tickRef.current?.focus()
      return
    }
    setSaving(true)
    try {
      const form = event.currentTarget
      const response = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { accept: 'application/json' } })
      if (!response.ok) throw new Error(`The disclaimer answered ${response.status}`)
      setProblem(null)
      setStep('accepted')
    } catch {
      setProblem('failed')
    } finally {
      setSaving(false)
    }
  }

  const decline = (event: React.MouseEvent) => {
    event.preventDefault()
    setStep('declined')
  }

  const declineHref = `/disclaimer/declined?kind=${kind}&slug=${encodeURIComponent(slug)}`

  return (
    <div className="preface-scope" data-step={step}>
      {step === 'accepted' ? null : (
        <div className="preface-layer" id="read-first">
          {step === 'declined' ? (
            <section className="preface-card" aria-labelledby="preface-declined-heading">
              <DeclinedMessage headingId="preface-declined-heading" headingRef={declinedRef} />
              <p>
                <button type="button" className="button button-secondary" onClick={() => setStep('asking')}>
                  Read the disclaimer again
                </button>
              </p>
            </section>
          ) : (
            <section className="preface-card" role="dialog" aria-labelledby="preface-heading" aria-describedby="preface-text">
              <p className="preface-subject">
                {SUBJECT_LABELS[kind]}: {title}
              </p>
              <h2 id="preface-heading" ref={headingRef} tabIndex={-1}>
                {DISCLAIMER.title}
              </h2>
              <div id="preface-text" className="preface-text">
                {DISCLAIMER.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
              <form className="preface-form" method="post" action="/disclaimer" onSubmit={accept}>
                <input type="hidden" name="kind" value={kind} />
                <input type="hidden" name="slug" value={slug} />
                <label className="preface-tick">
                  <input
                    ref={tickRef}
                    type="checkbox"
                    name="accept"
                    value="yes"
                    required
                    aria-invalid={problem === 'unticked' ? true : undefined}
                    aria-describedby={problem ? 'preface-problem' : undefined}
                    onChange={() => setProblem(null)}
                  />
                  <span>{DISCLAIMER.tick}</span>
                </label>
                {problem ? (
                  <p id="preface-problem" className="preface-problem" role="alert">
                    {PROBLEMS[problem]}
                  </p>
                ) : null}
                <div className="preface-actions">
                  <button
                    type="submit"
                    className="button"
                    disabled={saving}
                    data-umami-event={ANALYTICS_EVENTS.consent}
                    data-umami-event-kind={kind}
                    data-umami-event-slug={slug}
                  >
                    {saving ? 'Saving' : 'Accept and continue'}
                  </button>
                  <a className="preface-decline" href={declineHref} onClick={decline}>
                    No thanks
                  </a>
                </div>
              </form>
            </section>
          )}
        </div>
      )}
      <div ref={contentRef} className="preface-content" inert={step !== 'accepted'}>
        {children}
      </div>
    </div>
  )
}
