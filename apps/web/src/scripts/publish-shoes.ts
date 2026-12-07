/**
 * Lists the shoes in `fixtures/shoes.ts` with their specs: `pnpm payload run src/scripts/publish-shoes.ts`. Safe for
 * production. Shoes are matched by slug. A missing shoe is created; for a shoe that exists, only spec fields that are
 * still empty are filled, so nothing staff set is ever overwritten. A second run changes nothing.
 */
import config from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { SHOES, type ShoeFixture } from './fixtures/shoes'
import { seedStaffAccount } from './staff-account'

type ShoeData = RequiredDataFromCollectionSlug<'shoes'>

const SPEC_FIELDS = ['currentVersion', 'support', 'plate', 'weightGrams', 'dropMm', 'heelStackMm', 'forefootStackMm', 'bestFor'] as const satisfies readonly (keyof ShoeData & keyof ShoeFixture)[]
type SpecField = (typeof SPEC_FIELDS)[number]

const isEmpty = (value: unknown) => value === null || value === undefined || value === ''

const specsOf = (shoe: ShoeFixture) => Object.fromEntries(SPEC_FIELDS.flatMap((field) => (isEmpty(shoe[field]) ? [] : [[field, shoe[field]]]))) as Partial<Pick<ShoeData, SpecField>>

const payload = await getPayload({ config })
const context = { skipRevalidation: true }
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const asEditor = { user, overrideAccess: false, context } as const
let created = 0
let filled = 0

for (const shoe of SHOES) {
  const { docs } = await payload.find({ collection: 'shoes', where: { slug: { equals: shoe.slug } }, depth: 0, limit: 1, pagination: false })
  const existing = docs[0]
  const specs = specsOf(shoe)

  if (!existing) {
    const data: ShoeData = { slug: shoe.slug, brand: shoe.brand, model: shoe.model, category: shoe.category, description: shoe.description, ...specs }
    await payload.create({ collection: 'shoes', data, ...asEditor })
    console.log(`Added ${shoe.brand} ${shoe.model} (${Object.keys(specs).length} specs)`)
    created++
    continue
  }

  const missing = Object.fromEntries(Object.entries(specs).filter(([field]) => isEmpty(existing[field as SpecField]))) as Partial<Pick<ShoeData, SpecField>>
  const fields = Object.keys(missing)
  if (fields.length === 0) {
    console.log(`Kept ${shoe.brand} ${shoe.model} as it is`)
    continue
  }
  await payload.update({ collection: 'shoes', id: existing.id, data: missing, ...asEditor })
  console.log(`Filled ${fields.join(', ')} on ${shoe.brand} ${shoe.model}`)
  filled++
}

console.log(`Added ${created} and filled specs on ${filled} of ${SHOES.length} shoes`)
await refreshRunningSite(payload, [collectionTag('shoes')])
process.exit(0)
