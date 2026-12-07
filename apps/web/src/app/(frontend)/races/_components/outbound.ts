import { ANALYTICS_EVENTS, withUtm } from '@erc/domain'

/** What a link from a race page to another site is for; it becomes the link's `utm_medium`. */
export type RaceLinkKind = 'race-register' | 'race-site' | 'race-source' | 'race-calendar'

/**
 * The attributes of a link from a race page to another site: tagged so the organiser can see the visit came from
 * ERC, and counted by Umami with the race and the kind of link.
 */
export const raceLink = (slug: string, href: string, kind: RaceLinkKind) => ({
  href: withUtm(href, { medium: kind, campaign: 'races', content: slug }),
  rel: 'noopener',
  'data-umami-event': ANALYTICS_EVENTS.outbound,
  'data-umami-event-race-slug': slug,
  'data-umami-event-kind': kind,
})
