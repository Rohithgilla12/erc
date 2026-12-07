/**
 * Publishes the news in `fixtures/news.json`: `pnpm payload run src/scripts/publish-news.ts`. Safe against production.
 * Each item is matched by its source URL or its slug. A missing one is created and published. One that exists in any
 * state keeps everything staff wrote; the only change is its category, filled in when it has none, so a re-run never
 * undoes what staff edited, unpublished, or published. An item staff deleted comes back on the next run; take it out
 * of the fixture as well.
 *
 * Every item was checked against its source page before it went into the fixture: the headline and summary are the
 * club's own words, and `publishedOn` is the source's date. Add items the same way rather than from memory.
 */
import { readFileSync } from 'node:fs'

import { parseNewsCategory, type NewsCategory } from '@erc/domain'
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { seedStaffAccount } from './staff-account'

type NewsFixture = {
  headline: string
  slug: string
  summary: string
  sourceUrl: string
  sourceName: string
  /** YYYY-MM-DD. */
  publishedOn: string
  category: NewsCategory
  /** A race in `real-races.json`, linked only if it exists when the script runs. */
  relatedRaceSlug: string | null
}

const fixture: NewsFixture[] = JSON.parse(readFileSync(new URL('./fixtures/news.json', import.meta.url), 'utf8'))

const badCategory = fixture.find((item) => parseNewsCategory(item.category) === null)
if (badCategory) throw new Error(`"${badCategory.headline}" has no known category`)

const payload = await getPayload({ config })

// An editor may publish; an author could only submit for review.
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const asEditor = { user, overrideAccess: false, context: { skipRevalidation: true } }

async function raceId(slug: string | null): Promise<number | null> {
  if (!slug) return null
  const { docs } = await payload.find({
    collection: 'races',
    where: { slug: { equals: slug } },
    depth: 0,
    limit: 1,
    pagination: false,
    ...asEditor,
  })
  if (!docs[0]) console.log(`race ${slug} not found, published without a race link`)
  return docs[0]?.id ?? null
}

/**
 * In SQL on the live row and every saved version, and only where the category is empty: a Payload save would publish
 * the live copy over a draft revision staff have not published yet.
 */
async function fillCategory(id: number, category: NewsCategory): Promise<boolean> {
  const { rows } = await payload.db.drizzle.execute(sql`UPDATE news SET category = ${category} WHERE id = ${id} AND category IS NULL RETURNING id`)
  await payload.db.drizzle.execute(sql`UPDATE _news_v SET version_category = ${category} WHERE parent_id = ${id} AND version_category IS NULL`)
  return rows.length > 0
}

let created = 0
let present = 0
let categorised = 0
let failed = 0
for (const item of fixture) {
  const { docs } = await payload.find({
    collection: 'news',
    where: { or: [{ sourceUrl: { equals: item.sourceUrl } }, { slug: { equals: item.slug } }] },
    draft: true,
    depth: 0,
    limit: 1,
    pagination: false,
    ...asEditor,
  })
  const existing = docs[0]
  if (existing) {
    present++
    if (await fillCategory(existing.id, item.category)) {
      categorised++
      console.log(`exists, category set to ${item.category}: ${existing.slug}`)
    } else {
      console.log(`exists, left alone: ${existing.slug}`)
    }
    continue
  }
  const { relatedRaceSlug, ...fields } = item
  try {
    const doc = await payload.create({
      collection: 'news',
      data: { ...fields, relatedRace: await raceId(relatedRaceSlug), _status: 'published' },
      ...asEditor,
    })
    created++
    console.log(`created and published: ${doc.slug}`)
  } catch (error) {
    failed++
    console.error(`could not create "${item.headline}": ${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(`Created ${created}, found ${present} that already existed (${categorised} given a category), ${failed} failed, of ${fixture.length} news items`)
if (created > 0 || categorised > 0) await refreshRunningSite(payload, [collectionTag('news')])
process.exit(failed > 0 ? 1 : 0)
