import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { DISCLAIMER, DISCLAIMER_COOKIE_MAX_AGE_S, hasAcceptedDisclaimer, type ConsentSubject, type MemberId } from '@erc/domain'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'

import { getPost } from './learn'
import { getPlan } from './plans'

/** Holds the disclaimer version the reader accepted, so the gate stays away until the wording changes. */
export const DISCLAIMER_COOKIE = '__Host-erc_disclaimer'
/** A random id that ties one browser's acceptances together in the log without naming anyone. */
export const CONSENT_ID_COOKIE = '__Host-erc_consent_id'

export const consentCookie = () => ({ httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: DISCLAIMER_COOKIE_MAX_AGE_S })

/** Read per request: a page that calls this is never cached for another reader. */
export async function disclaimerAccepted(): Promise<boolean> {
  return hasAcceptedDisclaimer((await cookies()).get(DISCLAIMER_COOKIE)?.value)
}

/** Only published content can be accepted on, so a forged form cannot fill the log with made-up slugs. */
export const consentSubjectExists = async ({ kind, slug }: ConsentSubject): Promise<boolean> =>
  (kind === 'article' ? await getPost(slug) : await getPlan(slug)) !== null

export type ConsentEntry = { subject: ConsentSubject; member: MemberId | null; anonymousId: string }

/** One row per acceptance. No IP address, user agent, or other browser detail is stored. */
export async function recordConsent({ subject, member, anonymousId }: ConsentEntry): Promise<void> {
  const payload = await getPayload({ config })
  await payload.db.drizzle.execute(sql`
    INSERT INTO content_consents (disclaimer_version, member_id, anonymous_id, content_kind, content_slug)
    VALUES (${DISCLAIMER.version}, ${member}, ${anonymousId}::uuid, ${subject.kind}, ${subject.slug})
  `)
}
