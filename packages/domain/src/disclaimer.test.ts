import { describe, expect, it } from 'vitest'

import { consentSubjectPath, DISCLAIMER, hasAcceptedDisclaimer, parseAnonymousConsentId, parseConsentForm } from './disclaimer'
import type { Slug } from './primitives'

describe('hasAcceptedDisclaimer', () => {
  it('accepts only the current version', () => {
    expect(hasAcceptedDisclaimer(DISCLAIMER.version)).toBe(true)
    expect(hasAcceptedDisclaimer('2020-01-01')).toBe(false)
    expect(hasAcceptedDisclaimer('')).toBe(false)
    expect(hasAcceptedDisclaimer(undefined)).toBe(false)
  })
})

describe('parseConsentForm', () => {
  it('reads a ticked form', () => {
    expect(parseConsentForm({ kind: 'article', slug: 'recovery-and-sleep', accept: 'yes' })).toEqual({
      ok: true,
      value: { kind: 'article', slug: 'recovery-and-sleep' },
    })
  })

  it('keeps the subject when the box is not ticked', () => {
    expect(parseConsentForm({ kind: 'plan', slug: 'couch-to-5k' })).toEqual({
      ok: false,
      error: { kind: 'not_ticked', subject: { kind: 'plan', slug: 'couch-to-5k' } },
    })
  })

  it('refuses unknown kinds and slugs that could leave the site', () => {
    for (const form of [
      { kind: 'video', slug: 'x', accept: 'yes' },
      { kind: 'article', slug: '//evil.example', accept: 'yes' },
      { kind: 'article', slug: '../admin', accept: 'yes' },
      { kind: 'article', accept: 'yes' },
      { slug: 'recovery-and-sleep', accept: 'yes' },
    ]) {
      expect(parseConsentForm(form)).toEqual({ ok: false, error: { kind: 'invalid' } })
    }
  })
})

describe('consentSubjectPath', () => {
  it('returns to the article or the plan', () => {
    expect(consentSubjectPath({ kind: 'article', slug: 'recovery-and-sleep' as Slug })).toBe('/learn/recovery-and-sleep')
    expect(consentSubjectPath({ kind: 'plan', slug: 'couch-to-5k' as Slug })).toBe('/plans/couch-to-5k')
  })
})

describe('parseAnonymousConsentId', () => {
  it('keeps a UUID and drops anything else', () => {
    expect(parseAnonymousConsentId('3F2504E0-4F89-41D3-9A0C-0305E82C3301')).toBe('3f2504e0-4f89-41d3-9a0c-0305e82c3301')
    expect(parseAnonymousConsentId('not-an-id')).toBeNull()
    expect(parseAnonymousConsentId(undefined)).toBeNull()
  })
})

describe('DISCLAIMER', () => {
  it('is ASCII, so the plan PDF can print it', () => {
    for (const text of [DISCLAIMER.title, DISCLAIMER.tick, ...DISCLAIMER.paragraphs]) expect(text).toMatch(/^[\x20-\x7e]+$/)
  })
})
