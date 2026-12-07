/**
 * Gives the live training plans in `fixtures/plans.ts` their references, and the wording softened since they went live:
 * `pnpm --filter @erc/web payload run src/scripts/update-plan-references.ts`. Safe in production; a second run writes
 * nothing. Only a live plan with no revision in progress is written. References are added only to a plan that has
 * none, so any list staff have made stays. The overview, strength, and recovery text is replaced only where it is
 * still exactly what publish-plans.ts first wrote (`EARLIER_PLAN_WORDING` undoes the changes); text staff have edited
 * is skipped and printed. Plans that do not exist yet get everything from publish-plans.ts.
 */
import config from '@payload-config'
import { mayAct, type EditorialState } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { fingerprint } from './fixtures/fingerprint'
import type { PdfBlock } from './fixtures/plan-pdf'
import { planRichText } from './fixtures/plan-rich-text'
import { EARLIER_PLAN_WORDING, PLANS } from './fixtures/plans'
import { seedStaffAccount } from './staff-account'

const payload = await getPayload({ config })
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
if (!mayAct(user.role, 'publish')) throw new Error(`content-seed@erc.invalid is a ${user.role}, which cannot publish; make it an editor`)

// A fresh context per call: Payload keeps the object it is given as the request's context and hooks write to it.
const asEditor = () => ({ user, overrideAccess: false, context: { skipRevalidation: true } })

const TEXT_FIELDS = ['overview', 'strength', 'recovery'] as const

const earlier = (value: string) => EARLIER_PLAN_WORDING.reduce((result, [now, before]) => result.replaceAll(now, before), value)
const earlierBlocks = (blocks: readonly PdfBlock[]): PdfBlock[] =>
  blocks.map((item) => (item.kind === 'list' ? { ...item, items: item.items.map(earlier) } : { ...item, text: earlier(item.text) }))

let written = 0

for (const plan of PLANS) {
  const label = `plan ${plan.slug}`
  const found = (
    await payload.find({ collection: 'trainingPlans', where: { slug: { equals: plan.slug } }, draft: true, depth: 0, limit: 1, pagination: false, ...asEditor() })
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

  // The main row is what readers see; the draft read above may be a newer version.
  const live = await payload.findByID({ collection: 'trainingPlans', id: found.id, depth: 0, ...asEditor() })
  const stale = TEXT_FIELDS.filter((field) => fingerprint(live[field]) !== fingerprint(planRichText(plan[field])))
  const edited = stale.filter((field) => fingerprint(live[field]) !== fingerprint(planRichText(earlierBlocks(plan[field]))))
  if (edited.length > 0) console.log(`${label}: SKIPPED text: ${edited.join(', ')} edited by staff; left as it is`)
  const text = edited.length === 0 ? stale : []
  const addReferences = (live.references ?? []).length === 0 && plan.references.length > 0

  if (text.length === 0 && !addReferences) {
    if (edited.length === 0) console.log(`${label}: nothing to change`)
    continue
  }
  await payload.update({
    collection: 'trainingPlans',
    id: found.id,
    data: {
      ...Object.fromEntries(text.map((field) => [field, planRichText(plan[field])])),
      ...(addReferences ? { references: plan.references.map(({ title, url, publisher }) => ({ title, url, publisher })) } : {}),
      _status: 'published',
    },
    ...asEditor(),
  })
  written++
  console.log(`${label}: ${[addReferences ? `added ${plan.references.length} references` : '', text.length ? `updated ${text.join(', ')}` : ''].filter(Boolean).join('; ')}`)
}

console.log(`\n${written} plans updated`)
if (written) await refreshRunningSite(payload, (['trainingPlans'] as const).map(collectionTag))
process.exit(0)
