/**
 * Proves the record read rules against a migrated database: `pnpm payload run src/scripts/check-record-access.ts`.
 * Set `ERC_CHECK_URL` to a running site that shares this database and `REVALIDATE_SECRET` to repeat them over REST
 * and to check the API gate in `src/proxy.ts`. Everything it writes is removed.
 */
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { siteConfig } from '@/site-config'

import { FORGED_SESSION } from './fixtures/forged-session'

const payload = await getPayload({ config })
const db = payload.db.drizzle
const run = Date.now()
const slugs = { approved: `access-check-approved-${run}`, submitted: `access-check-submitted-${run}` }
const submitterEmail = `submitter-${run}@example.com`
const submitter = { name: 'Check Submitter', email: submitterEmail }
const failures: string[] = []

const expect = (label: string, actual: unknown, wanted: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(wanted)
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${JSON.stringify(actual)}`)
  if (!ok) failures.push(label)
}

const insertRace = (slug: string, state: 'approved' | 'submitted') =>
  db.execute(sql`
    WITH race AS (
      INSERT INTO races (name, slug, discipline, dates_start, dates_day_count, time_zone, location_kind,
        official_url, registration_url, status_kind, source_kind, last_verified_on, summary, moderation_state,
        moderation_submitter_name, moderation_submitter_email)
      VALUES (${slug}, ${slug}, 'road', '2099-01-01', 1, 'Asia/Kolkata', 'virtual',
        'https://example.org', 'https://example.org', 'scheduled', 'runner-submission', '2026-10-19', 'check', ${state},
        'Check Submitter', ${submitterEmail})
      RETURNING id
    )
    INSERT INTO races_distances (_order, _parent_id, id, metres, category, band)
    SELECT 1, id, ${`${slug}-d`}, 10000, '10k', '10k-to-half' FROM race`)

const visibleSlugs = async (user?: Record<string, unknown>) => {
  const { docs } = await payload.find({
    collection: 'races',
    overrideAccess: false,
    ...(user ? { user } : {}),
    where: { slug: { in: Object.values(slugs) } },
    sort: 'slug',
  })
  return docs.map((race) => race.slug)
}

const staff = await payload.create({
  collection: 'staff',
  data: { email: `access-check-${run}@erc.invalid`, password: `pw-${run}-check`, role: 'editor' },
})
// Payload's auth strategy tags the user with its collection; a Local API caller must do the same.
const staffUser = { ...staff, collection: 'staff' as const }
let athleteId: number | null = null
let mediaId: number | null = null

try {
  await insertRace(slugs.approved, 'approved')
  await insertRace(slugs.submitted, 'submitted')

  expect('anonymous sees only approved races', await visibleSlugs(), [slugs.approved])
  expect('staff see every race', await visibleSlugs(staffUser), [slugs.approved, slugs.submitted])

  const asked = await payload.find({
    collection: 'races',
    overrideAccess: false,
    where: { 'moderation.state': { equals: 'submitted' }, slug: { equals: slugs.submitted } },
  })
  expect('anonymous cannot query its way to a submitted race', asked.totalDocs, 0)

  const distances = await payload.find({ collection: 'races', overrideAccess: false, where: { slug: { equals: slugs.approved } } })
  expect('approved race reads with its distances', distances.docs[0]?.distances?.map((d) => d.band), ['10k-to-half'])

  const anonymousStaff = await payload.find({ collection: 'staff', overrideAccess: false }).then(
    () => 'allowed',
    (error: { status?: number }) => error.status,
  )
  expect('anonymous is refused staff accounts', anonymousStaff, 403)

  const approvedRace = { collection: 'races', overrideAccess: false, where: { slug: { equals: slugs.approved } } } as const
  expect('anonymous reads of an approved race leave out who submitted it', (await payload.find(approvedRace)).docs[0]?.moderation.submitter, undefined)
  expect('staff read who submitted a race', (await payload.find({ ...approvedRace, user: staffUser })).docs[0]?.moderation.submitter, submitter)

  const athlete = await payload.create({
    collection: 'athletes',
    user: staffUser,
    overrideAccess: false,
    data: {
      name: `Access Check ${run}`,
      slug: `access-check-athlete-${run}`,
      leaderboards: 'included',
      home: { city: 'Hyderabad', subdivision: 'IN-TS' },
      visibility: { profile: 'public', results: 'public', mileage: 'hidden' },
      moderation: { state: 'submitted', submitter },
      moderationDecision: 'approve',
    },
  })
  athleteId = athlete.id
  const approvedAthlete = { collection: 'athletes', id: athlete.id, overrideAccess: false } as const
  expect('anonymous reads of an approved athlete leave out who submitted it', (await payload.findByID(approvedAthlete)).moderation.submitter, undefined)
  expect('staff read who submitted an athlete', (await payload.findByID({ ...approvedAthlete, user: staffUser })).moderation.submitter, submitter)

  const site = process.env.ERC_CHECK_URL
  if (site) await overHttp(site, athlete)
  else console.log('SKIP REST and API gate cases: set ERC_CHECK_URL to a running site')
} finally {
  if (mediaId !== null) await payload.delete({ collection: 'media', id: mediaId })
  if (athleteId !== null) await payload.delete({ collection: 'athletes', id: athleteId })
  await db.execute(sql`DELETE FROM races WHERE slug IN (${slugs.approved}, ${slugs.submitted})`)
  await payload.delete({ collection: 'staff', id: staff.id })
}

async function overHttp(site: string, athlete: { id: number; slug: string; name: string }) {
  const request = (path: string, init: RequestInit = {}) => fetch(new URL(path, site), { redirect: 'manual', ...init })
  const status = async (path: string, init?: RequestInit) => (await request(path, init)).status
  const json = async (path: string, headers: Record<string, string>) => (await request(path, { headers })).json()

  const image = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#c03' } }).png().toBuffer()
  const media = await payload.create({
    collection: 'media',
    data: { alt: 'Access check' },
    file: { data: image, mimetype: 'image/png', name: `access-check-${run}.png`, size: image.length },
  })
  mediaId = media.id

  const listings = ['/api/media', '/api/races', '/api/athletes', '/api/resources', `/api/athletes/${athlete.id}`, '/api/staff']
  expect(
    'anonymous REST listings are not found',
    await Promise.all(listings.map((path) => status(path))),
    listings.map(() => 404),
  )
  const graphql = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query: '{ Races { docs { id } } }' }) }
  expect('anonymous GraphQL is not found', [await status('/api/graphql'), await status('/api/graphql', graphql), await status('/api/graphql-playground')], [404, 404, 404])
  expect(
    'GraphQL stays off for a credentialed request',
    await status('/api/graphql', { ...graphql, headers: { ...graphql.headers, ...FORGED_SESSION } }),
    404,
  )

  const file = await request(`/api/media/file/${media.filename}`)
  expect('anonymous readers still load uploaded images', [file.status, file.headers.get('content-type')], [200, 'image/png'])
  const me = await request('/api/staff/me')
  expect('the admin sign-in page can ask who is signed in', [me.status, ((await me.json()) as { user: unknown }).user], [200, null])
  const revalidate = await request('/api/revalidate', {
    method: 'POST',
    headers: { authorization: `Bearer ${siteConfig().revalidateSecret}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tags: ['collection:races'] }),
  })
  expect('scripts still revalidate the site', revalidate.status, 200)

  type Listed = { docs: { slug: string; moderation: { submitter?: unknown } }[] }
  const forged = (await json(`/api/races?where[slug][in]=${slugs.approved},${slugs.submitted}`, FORGED_SESSION)) as Listed
  expect('a forged session reads only approved races, without who submitted them', forged.docs.map((race) => [race.slug, race.moderation.submitter]), [
    [slugs.approved, undefined],
  ])
  // Athlete pages need a signed-in member, so REST keeps athletes from everyone but staff, approved or not.
  expect('a forged session is refused even an approved athlete', await status(`/api/athletes/${athlete.id}`, { headers: FORGED_SESSION }), 403)
  expect('a forged session is still refused staff accounts', await status('/api/staff', { headers: FORGED_SESSION }), 403)

  const login = await request('/api/staff/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: staff.email, password: `pw-${run}-check` }),
  })
  const { token } = (await login.json()) as { token?: string }
  expect('staff sign in through the admin endpoint', [login.status, typeof token], [200, 'string'])
  const signedIn = (await json(`/api/races?where[slug][in]=${slugs.approved},${slugs.submitted}&sort=slug`, { cookie: `payload-token=${token}` })) as Listed
  expect('signed-in staff read every race with its submitter', signedIn.docs.map((race) => [race.slug, race.moderation.submitter]), [
    [slugs.approved, submitter],
    [slugs.submitted, submitter],
  ])

  const staffAthlete = (await json(`/api/athletes/${athlete.id}`, { cookie: `payload-token=${token}` })) as Listed['docs'][number]
  expect('signed-in staff read the athlete with its submitter', [staffAthlete.slug, staffAthlete.moderation.submitter], [athlete.slug, submitter])
  const profile = await request(`/athletes/${athlete.slug}`)
  expect('the profile page sends a visitor who is not signed in to sign in', [profile.status, (await profile.text()).includes(athlete.name)], [307, false])
}

if (failures.length > 0) {
  console.error(`${failures.length} check(s) failed`)
  process.exit(1)
}
console.log('All record access checks passed')
process.exit(0)
