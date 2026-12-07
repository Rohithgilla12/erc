/**
 * Publishes the gear picks in `fixtures/gear.ts`: `pnpm --filter @erc/web payload run src/scripts/publish-gear.ts`.
 * Safe against production. Items are matched by slug. A missing item is created and published with links to whichever
 * of its related articles are published. An item that exists is never rewritten; the one exception is an empty
 * related-articles list on an item whose live copy is also its latest, which is filled so articles published after the
 * gear can be linked by running this again. Run it after the related articles are published, since a list filled with
 * some of them is no longer empty and gets no more. An item staff deleted comes back on the next run; take it out of
 * the fixture as well.
 */
import config from '@payload-config'
import { gearNeedsCaution, mayAct, type EditorialState } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { GEAR } from './fixtures/gear'
import { seedStaffAccount } from './staff-account'

const uncautioned = GEAR.filter((item) => gearNeedsCaution(item.category) && !item.caution?.trim()).map((item) => item.slug)
if (uncautioned.length > 0) throw new Error(`These items need a caution before they can be published: ${uncautioned.join(', ')}`)

const payload = await getPayload({ config })

const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
if (!mayAct(user.role, 'publish')) throw new Error(`content-seed@erc.invalid is a ${user.role}, which cannot publish; make it an editor`)

// One refresh at the end instead of one per document.
const asEditor = { user, overrideAccess: false, context: { skipRevalidation: true } }

const wantedPostSlugs = [...new Set(GEAR.flatMap((item) => item.related))]
const { docs: livePosts } = await payload.find({
  collection: 'posts',
  where: { and: [{ slug: { in: wantedPostSlugs } }, { _status: { equals: 'published' } }] },
  depth: 0,
  pagination: false,
  select: { slug: true },
  ...asEditor,
})
const postIds = new Map(livePosts.map((post) => [post.slug, post.id]))
const missingPosts = wantedPostSlugs.filter((slug) => !postIds.has(slug))
if (missingPosts.length > 0) console.log(`not published yet, so not linked: ${missingPosts.join(', ')}`)

const relatedIds = (slugs: readonly string[]) => slugs.flatMap((slug) => postIds.get(slug) ?? [])

let created = 0
let linked = 0
let failed = 0
for (const item of GEAR) {
  const relatedPosts = relatedIds(item.related)
  const { docs } = await payload.find({ collection: 'gear', where: { slug: { equals: item.slug } }, draft: true, depth: 0, limit: 1, pagination: false, ...asEditor })
  const existing = docs[0]
  try {
    if (!existing) {
      const { slug, name, brand, category, description, whyItHelps, caution, priceBandInr } = item
      const data = { slug, name, brand, category, description, whyItHelps, caution, priceBandInr, buyLinks: item.buyLinks.map((link) => ({ ...link })), relatedPosts }
      await payload.create({ collection: 'gear', data: { ...data, _status: 'published' }, ...asEditor })
      created++
      console.log(`created and published: ${item.slug}${relatedPosts.length ? ` (${relatedPosts.length} related)` : ''}`)
      continue
    }
    const workflow = existing.workflow as EditorialState
    // The draft read gives the latest version; a pending revision means staff are mid-edit, so the item is theirs.
    const untouched = workflow.live.kind === 'published' && workflow.revision.kind === 'none'
    if ((existing.relatedPosts ?? []).length > 0 || relatedPosts.length === 0 || !untouched) {
      console.log(`exists, left alone: ${item.slug}`)
      continue
    }
    await payload.update({ collection: 'gear', id: existing.id, data: { relatedPosts, _status: 'published' }, ...asEditor })
    linked++
    console.log(`exists, linked ${relatedPosts.length} related articles: ${item.slug}`)
  } catch (error) {
    failed++
    console.error(`could not publish ${item.slug}: ${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`Created ${created}, linked articles on ${linked}, ${failed} failed, of ${GEAR.length} gear items`)
if (created + linked > 0) await refreshRunningSite(payload, [collectionTag('gear')])
process.exit(failed > 0 ? 1 : 0)
