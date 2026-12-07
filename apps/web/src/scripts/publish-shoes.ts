/**
 * Lists the shoes in `fixtures/shoes.ts` with their specs, Indian MRP, release date, availability, buy links and lab
 * review: `pnpm payload run src/scripts/publish-shoes.ts`. Safe for production. Shoes are matched by slug. A missing
 * shoe is created; for a shoe that exists, only fields that are still empty are filled, so nothing staff set is ever
 * overwritten. A second run changes nothing.
 */
import config from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'
import type { Shoe } from '@/payload-types'

import { SHOES, type ShoeFixture } from './fixtures/shoes'
import { seedStaffAccount } from './staff-account'

type ShoeData = RequiredDataFromCollectionSlug<'shoes'>

/** Filled one by one when empty. */
const SINGLE_FIELDS = [
  'currentVersion',
  'support',
  'plate',
  'weightGrams',
  'dropMm',
  'heelStackMm',
  'forefootStackMm',
  'bestFor',
  'releasedOn',
  'availableInIndia',
  'labReviewUrl',
] as const satisfies readonly (keyof ShoeData & keyof ShoeFixture)[]

type Filled = Partial<Pick<ShoeData, (typeof SINGLE_FIELDS)[number] | 'mrpInr' | 'priceCheckedOn' | 'buyLinks'>>

const isEmpty = (value: unknown) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)

/**
 * What the fixture would write into `existing`, or everything it has when there is no existing shoe. The MRP and the day
 * it was checked travel together, so a price staff typed in never gets the fixture's date; the buy links are one list.
 */
const fillsFor = (shoe: ShoeFixture, existing: Shoe | null): Filled => {
  const free = (field: keyof Shoe) => existing === null || isEmpty(existing[field])
  const fills: Filled = {}
  for (const field of SINGLE_FIELDS) {
    if (!isEmpty(shoe[field]) && free(field)) Object.assign(fills, { [field]: shoe[field] })
  }
  if (shoe.mrpInr !== null && free('mrpInr')) Object.assign(fills, { mrpInr: shoe.mrpInr, priceCheckedOn: shoe.priceCheckedOn })
  if (shoe.buyLinks.length > 0 && free('buyLinks')) fills.buyLinks = shoe.buyLinks.map(({ retailer, url }) => ({ retailer, url, affiliate: false }))
  return fills
}

const payload = await getPayload({ config })
const context = { skipRevalidation: true }
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const asEditor = { user, overrideAccess: false, context } as const
let created = 0
let filled = 0

for (const shoe of SHOES) {
  const { docs } = await payload.find({ collection: 'shoes', where: { slug: { equals: shoe.slug } }, depth: 0, limit: 1, pagination: false })
  const existing = docs[0] ?? null

  if (!existing) {
    const fills = fillsFor(shoe, null)
    const data: ShoeData = { slug: shoe.slug, brand: shoe.brand, model: shoe.model, category: shoe.category, description: shoe.description, ...fills }
    await payload.create({ collection: 'shoes', data, ...asEditor })
    console.log(`Added ${shoe.brand} ${shoe.model} (${Object.keys(fills).length} fields)`)
    created++
    continue
  }

  const fills = fillsFor(shoe, existing)
  const fields = Object.keys(fills)
  if (fields.length === 0) {
    console.log(`Kept ${shoe.brand} ${shoe.model} as it is`)
    continue
  }
  await payload.update({ collection: 'shoes', id: existing.id, data: fills, ...asEditor })
  console.log(`Filled ${fields.join(', ')} on ${existing.brand} ${existing.model}`)
  filled++
}

console.log(`Added ${created} and filled fields on ${filled} of ${SHOES.length} shoes`)
await refreshRunningSite(payload, [collectionTag('shoes')])
process.exit(0)
