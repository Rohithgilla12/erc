import { describe, expect, it } from 'vitest'
import { parseLinkHref, parseReturnPath, parseTextLinkHref, signInPath } from './index'

describe('parseReturnPath', () => {
  it('returns a path on this site, with its query', () => {
    for (const path of ['/athletes', '/athletes/priya-reddy', '/athletes?state=telangana', '/me/intake']) expect(parseReturnPath(path)).toBe(path)
  })

  it('refuses another site, sign-in itself, the API, and anything that is not a path', () => {
    for (const path of ['//evil.example', '/\\evil.example', 'https://evil.example/', 'athletes', '', '/sign-in', '/sign-in?next=/me', '/api/v1/me', '/a b', `/${'x'.repeat(600)}`, null, ['/me'], 7]) {
      expect(parseReturnPath(path)).toBeNull()
    }
  })

  it('builds the sign-in link, and leaves out a return path it would refuse', () => {
    expect([signInPath('/athletes/priya-reddy'), signInPath('//evil.example'), signInPath()]).toEqual(['/sign-in?next=%2Fathletes%2Fpriya-reddy', '/sign-in', '/sign-in'])
  })
})

describe('parseLinkHref', () => {
  it('accepts paths on this site and https links', () => {
    for (const href of ['/', '/races', '/contact?topic=coaching#enquiry', 'https://www.instagram.com/endurancerunclubindia/']) {
      expect(parseLinkHref(href)).toEqual({ ok: true, value: href })
    }
  })

  it('refuses anything a browser would send to another scheme or another site', () => {
    for (const href of ['//evil.example', '/\\evil.example', 'http://example.com', 'javascript:alert(1)', 'races', '', '/ races', 'https://']) {
      expect(parseLinkHref(href).ok).toBe(false)
    }
  })
})

describe('parseTextLinkHref', () => {
  it('accepts what a button accepts, plus http, mailto and tel', () => {
    for (const href of ['/races', 'https://example.org/a?b#c', 'http://example.org/old', 'mailto:coach@example.org', 'mailto:coach@example.org?subject=Hi', 'tel:+919876543210']) {
      expect(parseTextLinkHref(href)).toEqual({ ok: true, value: href })
    }
  })

  it('refuses script, data and every other scheme, and links that leave the site by trickery', () => {
    for (const href of [
      'javascript:alert(1)',
      'JavaScript:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'file:///etc/passwd',
      'mailto:javascript:alert(1)',
      'tel:javascript:alert(1)',
      '//evil.example',
      'http:/evil.example',
      '',
    ]) {
      expect(parseTextLinkHref(href).ok).toBe(false)
    }
  })
})
