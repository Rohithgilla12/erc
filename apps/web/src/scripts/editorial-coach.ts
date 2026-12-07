import type { Payload } from 'payload'

export const EDITORIAL_COACH_SLUG = 'erc-coaching-team'

/**
 * The byline for content the club publishes as itself rather than as one named coach: articles and plans require a
 * coach, and a seed must never invent a person. Staff can add a named coach to any document later. It is matched by
 * slug and created published once; an existing record is used untouched, so edits made in /admin survive re-runs.
 */
export async function editorialCoach(payload: Payload, user: Parameters<Payload['create']>[0]['user']) {
  const { docs } = await payload.find({ collection: 'coaches', where: { slug: { equals: EDITORIAL_COACH_SLUG } }, depth: 0, limit: 1, pagination: false })
  if (docs[0]) return docs[0]
  return payload.create({
    collection: 'coaches',
    user,
    context: { skipRevalidation: true },
    data: {
      name: 'ERC Coaching Team',
      slug: EDITORIAL_COACH_SLUG,
      credentials: 'Written and reviewed by the Endurance Run Club coaching team.',
      _status: 'published',
    },
  })
}
