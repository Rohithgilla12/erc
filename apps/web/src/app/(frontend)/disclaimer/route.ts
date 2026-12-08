import { randomUUID } from 'node:crypto'

import { consentSubjectPath, DISCLAIMER, parseAnonymousConsentId, parseConsentForm } from '@erc/domain'
import { NextResponse, type NextRequest } from 'next/server'

import { CONSENT_ID_COOKIE, consentCookie, consentSubjectExists, DISCLAIMER_COOKIE, recordConsent } from '@/content/consent'
import { currentCaller } from '@/members/run'

const text = (body: string, status: number) => new Response(body, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } })

/** Relative, so the redirect stays on whatever host the reader used, behind the tunnel or not. */
const seeOther = (location: string) => new NextResponse(null, { status: 303, headers: { location, 'cache-control': 'no-store' } })

/** Another site's form must not be able to log an acceptance the reader never gave. */
const crossSite = (request: NextRequest) => {
  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite) return fetchSite !== 'same-origin'
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host !== (request.headers.get('x-forwarded-host') ?? request.headers.get('host'))
  } catch {
    return true
  }
}

/**
 * The accept button of the disclaimer on articles and plans. A plain form post sets the cookies and returns to the
 * page; the gate's script sends the same form asking for JSON and opens the page in place.
 */
export async function POST(request: NextRequest) {
  if (crossSite(request)) return text('Forbidden', 403)
  const json = request.headers.get('accept')?.includes('application/json') ?? false
  const form = await request.formData().catch(() => null)
  const parsed = parseConsentForm(form ? Object.fromEntries(form) : {})
  if (!parsed.ok) {
    if (parsed.error.kind === 'invalid') return text('Bad request', 400)
    return json ? Response.json({ error: 'not_ticked' }, { status: 422 }) : seeOther(`${consentSubjectPath(parsed.error.subject)}?disclaimer=unticked#read-first`)
  }
  const subject = parsed.value
  if (!(await consentSubjectExists(subject))) return text('Not found', 404)

  const caller = await currentCaller()
  const anonymousId = parseAnonymousConsentId(request.cookies.get(CONSENT_ID_COOKIE)?.value) ?? randomUUID()
  await recordConsent({ subject, member: caller.kind === 'member' ? caller.session.member : null, anonymousId })

  const response = json ? NextResponse.json({ accepted: DISCLAIMER.version }, { headers: { 'cache-control': 'no-store' } }) : seeOther(consentSubjectPath(subject))
  response.cookies.set(DISCLAIMER_COOKIE, DISCLAIMER.version, consentCookie())
  response.cookies.set(CONSENT_ID_COOKIE, anonymousId, consentCookie())
  return response
}
