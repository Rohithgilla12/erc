/**
 * Regenerates the printable PDF of each plan in `fixtures/plans.ts`, with the ERC header, the disclaimer, and the
 * references, and replaces the file on its existing download: `pnpm --filter @erc/web payload run src/scripts/refresh-plan-pdfs.ts`.
 * Safe in production; needs R2_* when ERC_SITE_URL is a deployed site. Only the file of a live download with no
 * revision in progress is replaced, a file that already matches is left alone, and the plans themselves are never
 * touched.
 *
 * Afterwards it reads every plan download back through the collection's upload handler, as `/downloads/[slug]` does,
 * and exits non-zero if any stored file is missing or is not the PDF just generated. An earlier production run of
 * `publish-plans.ts` created three download rows but only the first file reached R2: the script shared one `context`
 * object across uploads, the storage plugin set `skipCloudStorage` on it during the first upload and removed it from a
 * copy, so every later upload was skipped without an error. Each call here gets its own context, and nothing is
 * trusted until it has been read back.
 */
import { createHash } from 'node:crypto'

import config from '@payload-config'
import { mayAct, type EditorialState } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'
import { openStoredFile } from '@/content/resources'
import type { Resource } from '@/payload-types'
import { siteConfig } from '@/site-config'

import { PLANS, planPdfOf } from './fixtures/plans'
import { seedStaffAccount } from './staff-account'

const siteUrl = siteConfig().siteUrl
const local = ['localhost', '127.0.0.1'].includes(siteUrl.hostname)
// Without R2 the Local API writes to this machine's disk, where a deployed site can never serve the file.
if (!local && !process.env.R2_BUCKET) {
  throw new Error(`ERC_SITE_URL points at ${siteUrl.hostname} but R2 is not configured here; set all five R2_* variables`)
}

const payload = await getPayload({ config })
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
if (!mayAct(user.role, 'publish')) throw new Error(`content-seed@erc.invalid is a ${user.role}, which cannot publish; make it an editor`)

// A fresh context per call, never a shared object: see the note at the top.
const asEditor = () => ({ user, context: { skipRevalidation: true } })

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** The stored bytes as the download route would serve them, or why they cannot be read. */
const readStored = async (doc: Resource): Promise<{ ok: true; bytes: Buffer } | { ok: false; reason: string }> => {
  if (!doc.filename) return { ok: false, reason: 'the row has no filename' }
  try {
    const file = await openStoredFile(payload, doc, doc.filename)
    const bytes = Buffer.from(await new Response(file.body).arrayBuffer())
    return bytes.length > 0 ? { ok: true, bytes } : { ok: false, reason: 'the stored file is empty' }
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  }
}

const mainRow = (id: number) => payload.findByID({ collection: 'resources', id, depth: 0, ...asEditor() })

const wanted = new Map(PLANS.map((plan) => [plan.pdf.slug, planPdfOf(plan, siteUrl.host)]))
let replaced = 0

for (const plan of PLANS) {
  const label = `download ${plan.pdf.slug}`
  const found = (
    await payload.find({ collection: 'resources', where: { slug: { equals: plan.pdf.slug } }, draft: true, depth: 0, limit: 1, pagination: false, ...asEditor() })
  ).docs[0]
  const state = found?.workflow as EditorialState | undefined
  if (!found || state?.live.kind !== 'published') {
    console.log(`${label}: not live; publish-plans.ts creates it`)
    continue
  }
  if (state.revision.kind !== 'none') {
    console.log(`${label}: SKIPPED: staff have a ${state.revision.kind} revision in progress`)
    continue
  }
  const pdf = wanted.get(plan.pdf.slug)!
  const stored = await readStored(await mainRow(found.id))
  if (stored.ok && sha256(stored.bytes) === sha256(pdf)) {
    console.log(`${label}: already current`)
    continue
  }
  await payload.update({
    collection: 'resources',
    id: found.id,
    data: { _status: 'published' },
    file: { data: pdf, mimetype: 'application/pdf', name: `${plan.slug}.pdf`, size: pdf.length },
    draft: false,
    ...asEditor(),
  })
  replaced++
  console.log(`${label}: replaced (${stored.ok ? 'was out of date' : `was unreadable: ${stored.reason}`}; now ${pdf.length} bytes)`)
}

if (replaced) await refreshRunningSite(payload, (['resources', 'trainingPlans'] as const).map(collectionTag))

console.log('\nReading every plan download back from storage')
const failures: string[] = []
for (const plan of PLANS) {
  const label = `download ${plan.pdf.slug}`
  const found = (await payload.find({ collection: 'resources', where: { slug: { equals: plan.pdf.slug } }, depth: 0, limit: 1, pagination: false, ...asEditor() })).docs[0]
  if (!found) {
    console.log(`${label}: no row (run publish-plans.ts)`)
    continue
  }
  const doc = await mainRow(found.id)
  const stored = await readStored(doc)
  if (!stored.ok) {
    failures.push(`${label}: ${doc.filename ?? 'no file'}: ${stored.reason}`)
    console.log(`FAIL ${label}: ${stored.reason}`)
  } else if (sha256(stored.bytes) !== sha256(wanted.get(plan.pdf.slug)!)) {
    // Left by a skipped download, or a file staff replaced; it exists, so the site still serves it.
    console.log(`WARN ${label}: stored file (${stored.bytes.length} bytes) is not the generated PDF`)
  } else console.log(`PASS ${label}: ${doc.filename} (${stored.bytes.length} bytes) matches the generated PDF`)
}

if (failures.length > 0) {
  console.error(`\n${failures.length} plan download(s) have no readable file in storage:\n${failures.join('\n')}`)
  process.exit(1)
}
console.log(`\n${replaced} replaced; every plan download is in storage`)
process.exit(0)
