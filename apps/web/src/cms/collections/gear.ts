import { GEAR_CATEGORIES, GEAR_PRICE_BANDS, gearNeedsCaution, parseGearCategory } from '@erc/domain'
import type { TextareaFieldValidation } from 'payload'
import { textarea } from 'payload/shared'

import { slugField } from '../editorial-fields'
import { httpsUrlField, labelsOf, optionsFrom } from '../fields'
import { defineEditorial } from '../kinds'

const cautionRule: TextareaFieldValidation = (value, args) => {
  const category = parseGearCategory((args.siblingData as { category?: unknown } | undefined)?.category)
  if (category && gearNeedsCaution(category) && !value?.trim()) {
    return 'Gels, electrolytes, and supports need a caution that says who should check with their coach or doctor first'
  }
  return textarea(value, args)
}

/**
 * Running kit the club points runners to, in the club's own words, with links to Indian retailers. Editorial, so a new
 * item or a changed caution goes live only when an editor publishes it.
 */
export const Gear = defineEditorial({
  slug: 'gear',
  labels: { singular: 'Gear item', plural: 'Gear' },
  admin: { useAsTitle: 'name', defaultColumns: ['name', 'brand', 'category', 'priceBandInr'] },
  defaultSort: 'name',
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, maxLength: 100, admin: { description: 'The product as the retailer names it, without the brand.' } },
        { name: 'brand', type: 'text', required: true, maxLength: 60 },
      ],
    },
    slugField({ from: 'name' }),
    { name: 'category', type: 'select', required: true, index: true, options: optionsFrom(labelsOf(GEAR_CATEGORIES)) },
    {
      name: 'description',
      type: 'textarea',
      required: true,
      maxLength: 600,
      admin: { description: 'What it is and how it is made, in your own words. Never copy a brand or retailer description.' },
    },
    {
      name: 'whyItHelps',
      label: 'Why it helps',
      type: 'textarea',
      required: true,
      maxLength: 800,
      admin: { description: 'When and why a runner would reach for it.' },
    },
    {
      name: 'caution',
      type: 'textarea',
      maxLength: 800,
      validate: cautionRule,
      admin: {
        description: 'Required for gels, electrolytes, supports, caffeine, supplements, and anything medical. Say who should check with their coach or doctor first.',
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'A photo staff took, or one an affiliate programme lets us use. Never copy a retailer’s photo.' },
    },
    {
      name: 'priceBandInr',
      label: 'Price band',
      type: 'select',
      options: optionsFrom(labelsOf(GEAR_PRICE_BANDS)),
      admin: { position: 'sidebar', description: 'Roughly what it costs at the links below. Leave empty rather than guess.' },
    },
    {
      name: 'buyLinks',
      label: 'Where to buy',
      type: 'array',
      minRows: 1,
      maxRows: 4,
      admin: { description: 'Product pages at Indian retailers, checked by opening them. Tracking tags are added on the page.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'retailer', type: 'text', required: true, maxLength: 40, admin: { placeholder: 'Decathlon' } },
            httpsUrlField('url', { required: true }),
          ],
        },
      ],
    },
    { name: 'relatedPosts', label: 'Related articles', type: 'relationship', relationTo: 'posts', hasMany: true, maxRows: 4 },
  ],
})
