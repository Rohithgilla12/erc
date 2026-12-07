import { describe, expect, it } from 'vitest'

import { withUtm } from './outbound'

describe('withUtm', () => {
  it('adds source, medium, campaign and content', () => {
    const url = new URL(withUtm('https://example.com/race?x=1', { medium: 'race-register', campaign: 'races', content: 'pune-2026' }))
    expect(url.searchParams.get('x')).toBe('1')
    expect(url.searchParams.get('utm_source')).toBe('endurancerunclub')
    expect(url.searchParams.get('utm_medium')).toBe('race-register')
    expect(url.searchParams.get('utm_campaign')).toBe('races')
    expect(url.searchParams.get('utm_content')).toBe('pune-2026')
  })

  it('keeps utm parameters the link already has', () => {
    const url = new URL(withUtm('https://example.com/?utm_source=partner', { medium: 'shoe-buy', campaign: 'shoes' }))
    expect(url.searchParams.get('utm_source')).toBe('partner')
    expect(url.searchParams.get('utm_medium')).toBe('shoe-buy')
    expect(url.searchParams.has('utm_content')).toBe(false)
  })

  it('leaves site paths, mailto links and junk alone', () => {
    for (const href of ['/races', 'mailto:a@b.co', 'not a url', 'javascript:alert(1)']) expect(withUtm(href, { medium: 'm', campaign: 'c' })).toBe(href)
  })
})
