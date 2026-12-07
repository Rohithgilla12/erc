import config from '@payload-config'
import { parseGearCategory, parseGearPriceBand, type GearCategory, type GearPriceBand, type HttpsUrl, type Id, type Instant, type Slug } from '@erc/domain'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { collectionTag } from '@/cms/revalidate'
import type { Gear as GearDoc, Post as PostDoc } from '@/payload-types'

import { fail, mediaUrl, nonEmpty, parsing, slugOf, type Logger } from './published'

export const gearPath = (item: { slug: string }) => `/gear/${item.slug}`

export type GearBuyLink = { retailer: string; url: HttpsUrl }

/** A published gear item. `related` holds only published articles, so every link leads somewhere. */
export type GearItem = {
  id: Id<'gear'>
  slug: Slug
  name: string
  brand: string
  category: GearCategory
  description: string
  whyItHelps: string
  caution: string | null
  image: { url: HttpsUrl; alt: string } | null
  priceBand: GearPriceBand | null
  buyLinks: readonly GearBuyLink[]
  related: readonly { slug: Slug; title: string }[]
  updatedAt: Instant
}

// Related articles are a second editorial collection, so unpublishing one takes it off cached gear pages too.
const cachedRead = <A extends unknown[], R>(key: string, read: (payload: Payload, ...args: A) => Promise<R>) =>
  unstable_cache(async (...args: A) => read(await getPayload({ config }), ...args), [key], {
    tags: [collectionTag('gear'), collectionTag('posts'), collectionTag('media')],
    revalidate: 3600,
  })

const anonymous = { overrideAccess: false, draft: false, depth: 1, populate: { posts: { title: true, slug: true } } } as const

const httpsUrl = (value: string | null | undefined, field: string): HttpsUrl => {
  try {
    if (value && new URL(value).protocol === 'https:') return value as HttpsUrl
  } catch {
    // An unparseable URL fails the same way as a non-https one.
  }
  return fail(field)
}

// Anonymous reads leave unpublished articles as bare ids.
const relatedOf = (posts: GearDoc['relatedPosts']): GearItem['related'] =>
  (posts ?? []).flatMap((post: number | PostDoc) => (typeof post === 'object' && post.title ? [{ slug: slugOf(post.slug), title: post.title }] : []))

/** The one mapping from a CMS document to a public gear item. */
export const parseGearDoc = (doc: GearDoc) =>
  parsing((): GearItem => {
    const url = mediaUrl(doc.image)
    return {
      id: doc.id as Id<'gear'>,
      slug: slugOf(doc.slug),
      name: nonEmpty(doc.name, 'name'),
      brand: nonEmpty(doc.brand, 'brand'),
      category: parseGearCategory(doc.category) ?? fail('category'),
      description: nonEmpty(doc.description, 'description'),
      whyItHelps: nonEmpty(doc.whyItHelps, 'whyItHelps'),
      caution: doc.caution?.trim() || null,
      image: url && typeof doc.image === 'object' && doc.image ? { url, alt: doc.image.alt || `${doc.brand} ${doc.name}` } : null,
      priceBand: parseGearPriceBand(doc.priceBandInr),
      buyLinks: (doc.buyLinks ?? []).map((link, index) => ({
        retailer: nonEmpty(link.retailer, `buyLinks.${index}.retailer`),
        url: httpsUrl(link.url, `buyLinks.${index}.url`),
      })),
      related: relatedOf(doc.relatedPosts),
      updatedAt: doc.updatedAt as Instant,
    }
  })

const parseAll = (docs: readonly GearDoc[], logger: Logger) =>
  docs.flatMap((doc) => {
    const parsed = parseGearDoc(doc)
    if (parsed.ok) return [parsed.value]
    logger.error({ gear: doc.id, slug: doc.slug, field: parsed.error }, 'Skipping a gear item that does not parse')
    return []
  })

/** Uncached; pages call `listGear`. Exported for scripts that run outside Next.js. */
export async function queryGear(payload: Payload): Promise<GearItem[]> {
  const { docs } = await payload.find({ collection: 'gear', ...anonymous, sort: ['name', 'id'], pagination: false })
  return parseAll(docs, payload.logger)
}

const readGear = cachedRead('gear:list', queryGear)

/** Every published gear item by name. The page groups them by category. */
export const listGear = cache(() => readGear())

const readSlugs = cachedRead('gear:slugs', async (payload): Promise<string[]> => {
  const { docs } = await payload.find({ collection: 'gear', overrideAccess: false, draft: false, depth: 0, pagination: false, select: { slug: true } })
  return docs.map((doc) => doc.slug)
})

/** Uncached; pages call `getGearItem`. Exported for scripts that run outside Next.js. */
export async function gearBySlug(payload: Payload, slug: string): Promise<GearItem | null> {
  const { docs } = await payload.find({ collection: 'gear', ...anonymous, where: { slug: { equals: slug } }, limit: 1, pagination: false })
  return parseAll(docs, payload.logger)[0] ?? null
}

const readItem = cachedRead('gear:get', gearBySlug)

/** A published item by slug. Unknown slugs are answered from the cached slug list, so a made-up URL adds no cache entry. */
export const getGearItem = cache(async (slug: string): Promise<GearItem | null> => ((await readSlugs()).includes(slug) ? readItem(slug) : null))
