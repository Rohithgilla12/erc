/**
 * Publishes the club's three training plans in `fixtures/plans.ts`, each with a printable PDF that is also listed on
 * /resources: `pnpm payload run src/scripts/publish-plans.ts`. Safe for production. Plans and downloads are matched by
 * slug and only ever created: a plan that already exists, published or not, is left exactly as staff have it, and an
 * existing download is linked rather than replaced. A second run changes nothing.
 */
import config from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { editorialCoach } from './editorial-coach'
import type { PdfBlock } from './fixtures/plan-pdf'
import { PLANS, planPdfOf, type FixtureTarget } from './fixtures/plans'
import { seedStaffAccount } from './staff-account'

type PlanData = RequiredDataFromCollectionSlug<'trainingPlans'>
type SessionData = PlanData['weeks'][number]['sessions'][number]
type RichText = PlanData['overview']

const siteHost = (() => {
  try {
    return new URL(process.env.ERC_SITE_URL ?? '').hostname
  } catch {
    return ''
  }
})()
// Without R2 the Local API writes uploads to this machine's disk, where a deployed site can never serve them. A partial
// R2 set already stops the config from loading, so one variable stands for all five.
if (siteHost && siteHost !== 'localhost' && siteHost !== '127.0.0.1' && !process.env.R2_BUCKET) {
  throw new Error(`ERC_SITE_URL points at ${siteHost} but R2 is not configured here; set all five R2_* variables so the PDFs reach the site`)
}

const block = { version: 1, direction: 'ltr' as const, format: '' as const, indent: 0 }
const text = (value: string) => ({ type: 'text', version: 1, text: value, format: 0, style: '', mode: 'normal', detail: 0 })

const richText = (blocks: readonly PdfBlock[]): RichText => ({
  root: {
    ...block,
    type: 'root',
    children: blocks.map((item) => {
      switch (item.kind) {
        case 'heading':
          return { ...block, type: 'heading', tag: 'h3', children: [text(item.text)] }
        case 'paragraph':
          return { ...block, type: 'paragraph', textFormat: 0, children: [text(item.text)] }
        case 'list':
          return {
            ...block,
            type: 'list',
            listType: 'bullet',
            tag: 'ul',
            start: 1,
            children: item.items.map((entry, index) => ({ ...block, type: 'listitem', value: index + 1, children: [text(entry)] })),
          }
      }
    }),
  },
})

const targetData = (target: FixtureTarget): SessionData['target'] =>
  target.kind === 'duration'
    ? { kind: 'duration', seconds: target.minutes * 60 }
    : target.kind === 'distance'
      ? { kind: 'distance', metres: Math.round(target.km * 1000) }
      : { kind: 'none' }

const payload = await getPayload({ config })
const context = { skipRevalidation: true }
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const publish = { draft: false, context, user } as const

const bySlug = async <S extends 'trainingPlans' | 'resources'>(collection: S, slug: string) =>
  (await payload.find({ collection, where: { slug: { equals: slug } }, draft: true, depth: 0, limit: 1, pagination: false })).docs[0]

const coach = await editorialCoach(payload, user)
let created = 0

for (const plan of PLANS) {
  const existing = await bySlug('trainingPlans', plan.slug)
  if (existing) {
    console.log(`Skipped ${plan.slug}: a plan with this slug already exists (${existing._status ?? 'draft'}), so staff's version stays`)
    continue
  }

  let resource = await bySlug('resources', plan.pdf.slug)
  if (resource) console.log(`Linking existing download ${plan.pdf.slug} (${resource._status ?? 'draft'}) to ${plan.slug}`)
  else {
    const pdf = planPdfOf(plan)
    resource = await payload.create({
      collection: 'resources',
      data: {
        title: plan.pdf.title,
        slug: plan.pdf.slug,
        description: plan.pdf.description,
        category: 'plan-pdf',
        access: { kind: 'free' },
        _status: 'published',
      },
      file: { data: pdf, mimetype: 'application/pdf', name: `${plan.slug}.pdf`, size: pdf.length },
      ...publish,
    })
    console.log(`Published download ${resource.slug} (${pdf.length} bytes)`)
  }

  const data: PlanData = {
    title: plan.title,
    slug: plan.slug,
    goal: plan.goal,
    level: plan.level,
    prerequisites: plan.prerequisites,
    audience: plan.audience,
    overview: richText(plan.overview),
    weeks: plan.weeks.map((week) => ({
      focus: week.focus,
      sessions: week.sessions.map(
        (session): SessionData => ({
          day: String(session.day) as SessionData['day'],
          title: session.title,
          intensity: session.intensity,
          target: targetData(session.target),
          notes: session.notes,
        }),
      ),
    })),
    strength: richText(plan.strength),
    recovery: richText(plan.recovery),
    coaches: [coach.id],
    access: { kind: 'free' },
    pdf: resource.id,
    seo: { description: plan.seoDescription },
    _status: 'published',
  }
  const doc = await payload.create({ collection: 'trainingPlans', data, ...publish })
  console.log(`Published plan ${doc.slug}: ${doc.weeks.length} weeks`)
  created++
}

console.log(`Published ${created} of ${PLANS.length} plans`)
await refreshRunningSite(payload, (['coaches', 'resources', 'trainingPlans'] as const).map(collectionTag))
process.exit(0)
