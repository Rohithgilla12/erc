import { describe, expect, it } from 'vitest'

import { withUtm } from './outbound'

describe('withUtm', () => {
  it('adds source, medium, campaign and content', () => {
    expect(withUtm('https://example.com/race?x=1#top', { medium: 'race-register', campaign: 'races', content: 'pune 2026' })).toBe(
      'https://example.com/race?x=1&utm_source=endurancerunclub&utm_medium=race-register&utm_campaign=races&utm_content=pune%202026#top',
    )
    expect(withUtm('https://example.com', { medium: 'm', campaign: 'c' })).toBe('https://example.com?utm_source=endurancerunclub&utm_medium=m&utm_campaign=c')
    expect(withUtm('https://example.com/a?', { medium: 'm', campaign: 'c' })).toBe('https://example.com/a?utm_source=endurancerunclub&utm_medium=m&utm_campaign=c')
  })

  it('keeps utm parameters the link already has', () => {
    expect(withUtm('https://example.com/?utm_source=partner', { medium: 'shoe-buy', campaign: 'shoes' })).toBe(
      'https://example.com/?utm_source=partner&utm_medium=shoe-buy&utm_campaign=shoes',
    )
  })

  it('leaves site paths, mailto links and junk alone', () => {
    for (const href of ['/races', 'mailto:a@b.co', 'not a url', 'javascript:alert(1)']) expect(withUtm(href, { medium: 'm', campaign: 'c' })).toBe(href)
  })
})
