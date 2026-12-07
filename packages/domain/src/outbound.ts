/**
 * Tags a link to another site so its owner can see the visit came from ERC. Existing utm_* parameters are kept, so a
 * partner's own tagged link is never overwritten. Anything that is not an absolute http(s) URL comes back unchanged.
 */
export type OutboundTag = {
  /** What kind of link this is, such as `race-register`, `shoe-buy`, `gear-buy`, `news-source`, `reading`. */
  medium: string
  /** The page section or collection, such as `races`, `shoes`, `gear`, `news`, `learn`. */
  campaign: string
  /** The specific item, usually its slug. */
  content?: string
}

export const UTM_SOURCE = 'endurancerunclub'

export function withUtm(href: string, tag: OutboundTag): string {
  if (!/^https?:\/\/[^\s/?#]+/i.test(href)) return href
  const hashAt = href.indexOf('#')
  const base = hashAt === -1 ? href : href.slice(0, hashAt)
  const hash = hashAt === -1 ? '' : href.slice(hashAt)
  const queryAt = base.indexOf('?')
  const query = queryAt === -1 ? '' : base.slice(queryAt + 1)
  const present = new Set(query.split('&').filter(Boolean).map((pair) => decodeURIComponent(pair.split('=')[0] ?? '')))
  const added = (
    [
      ['utm_source', UTM_SOURCE],
      ['utm_medium', tag.medium],
      ['utm_campaign', tag.campaign],
      ['utm_content', tag.content],
    ] as const
  )
    .filter(([name, value]) => value && !present.has(name))
    .map(([name, value]) => `${name}=${encodeURIComponent(value as string)}`)
  if (added.length === 0) return href
  const separator = queryAt === -1 ? '?' : query === '' ? '' : '&'
  return `${base}${separator}${added.join('&')}${hash}`
}

/**
 * Umami counts a click on any element carrying `data-umami-event`. Every outbound or key action uses one of these
 * names, with `data-umami-event-<key>` attributes for detail (slug, brand, kind), so the dashboard stays readable.
 */
export const ANALYTICS_EVENTS = {
  outbound: 'outbound-click',
  share: 'share',
  like: 'like',
  comment: 'comment-submit',
  consent: 'disclaimer-accept',
  download: 'download',
  signUp: 'sign-up',
  intakeSave: 'intake-save',
  nearMe: 'near-me',
  filter: 'filter',
} as const
