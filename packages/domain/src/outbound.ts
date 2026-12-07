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
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return href
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return href
  const set = (name: string, value: string | undefined) => {
    if (value && !url.searchParams.has(name)) url.searchParams.set(name, value)
  }
  set('utm_source', UTM_SOURCE)
  set('utm_medium', tag.medium)
  set('utm_campaign', tag.campaign)
  set('utm_content', tag.content)
  return url.toString()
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
