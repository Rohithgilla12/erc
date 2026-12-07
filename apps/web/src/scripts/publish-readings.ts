/**
 * Publishes the reading list in `fixtures/readings.json`: `pnpm payload run src/scripts/publish-readings.ts`. Safe
 * against production. Each item is matched by its URL; a missing one is created and published, and one that exists in
 * any state is left alone, so a re-run never undoes what staff edited, unpublished, or published. An item staff
 * deleted comes back on the next run; take it out of the fixture as well.
 *
 * Every item was opened and checked on `checkedOn`: the title and summary are the club's own words, never the
 * source's, and `publishedOn` is the date the source shows, or null when it shows none. Add items the same way.
 * Topics are linked by slug only if they exist when the script runs.
 */
import { readFileSync } from 'node:fs'

import config from '@payload-config'
import type { ReadingSourceKind } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { seedStaffAccount } from './staff-account'

type ReadingFixture = {
  title: string
  summary: string
  url: string
  sourceName: string
  sourceKind: ReadingSourceKind
  /** Topic slugs. */
  topics: string[]
  /** YYYY-MM-DD, or null when the source shows no date. */
  publishedOn: string | null
  medical: boolean
  /** YYYY-MM-DD, when the link was last opened and its content confirmed. Not stored. */
  checkedOn: string
}

const fixture: ReadingFixture[] = JSON.parse(readFileSync(new URL('./fixtures/readings.json', import.meta.url), 'utf8'))

const payload = await getPayload({ config })

// An editor may publish; an author could only submit for review.
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const asEditor = { user, overrideAccess: false, context: { skipRevalidation: true } }

const { docs: topics } = await payload.find({ collection: 'topics', draft: true, depth: 0, pagination: false, ...asEditor })
const topicIds = new Map(topics.map((topic) => [topic.slug, topic.id]))

let created = 0
let present = 0
let failed = 0
// Created last-first: the lists show the newest first, so they come out in the fixture's order.
for (const item of [...fixture].reverse()) {
  const { docs } = await payload.find({
    collection: 'readings',
    where: { url: { equals: item.url } },
    draft: true,
    depth: 0,
    limit: 1,
    pagination: false,
    ...asEditor,
  })
  if (docs[0]) {
    present++
    console.log(`exists, left alone: ${item.url}`)
    continue
  }
  const { checkedOn: _checkedOn, topics: slugs, ...fields } = item
  const missing = slugs.filter((slug) => !topicIds.has(slug))
  if (missing.length > 0) console.log(`topics ${missing.join(', ')} not found, linked without them: ${item.url}`)
  try {
    await payload.create({
      collection: 'readings',
      data: { ...fields, topics: slugs.flatMap((slug) => topicIds.get(slug) ?? []), _status: 'published' },
      ...asEditor,
    })
    created++
    console.log(`created and published: ${item.url}`)
  } catch (error) {
    failed++
    console.error(`could not create "${item.title}": ${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`Created ${created}, left ${present} that already existed, ${failed} failed, of ${fixture.length} readings`)
if (created > 0) await refreshRunningSite(payload, [collectionTag('readings')])
process.exit(failed > 0 ? 1 : 0)
