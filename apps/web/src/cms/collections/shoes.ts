import { INDIA_AVAILABILITY, parseSlug, SHOE_CATEGORIES, SHOE_PLATES, SHOE_SUPPORT } from '@erc/domain'
import type { CollectionBeforeDeleteHook, TextFieldSingleValidation } from 'payload'
import { text } from 'payload/shared'

import { httpsUrlField, labelsOf, localDateField, optionsFrom } from '../fields'
import { defineRecord } from '../kinds'

const shoeSlug: TextFieldSingleValidation = (value, args) =>
  value && !parseSlug(value).ok ? 'Use lower-case letters and digits joined by single hyphens, such as asics-novablast-5' : text(value, args)

/** Reviews hold their subject in a join table, so deleting the subject alone would leave reviews about nothing. */
export const deleteReviewsOf =
  (kind: 'shoes' | 'races'): CollectionBeforeDeleteHook =>
  async ({ id, req }) => {
    await req.payload.delete({ collection: 'reviews', where: { subjectKey: { equals: `${kind}:${id}` } }, overrideAccess: true, req })
    if (kind === 'races') await req.payload.delete({ collection: 'questions', where: { race: { equals: id } }, overrideAccess: true, req })
  }

/** Running shoes staff list so members can review them. Everything here is public. */
export const Shoes = defineRecord({
  slug: 'shoes',
  visibility: 'public',
  labels: { singular: 'Shoe', plural: 'Shoes' },
  defaultSort: 'brand',
  admin: { useAsTitle: 'model', defaultColumns: ['brand', 'model', 'category', 'mrpInr', 'availableInIndia'] },
  hooks: { beforeDelete: [deleteReviewsOf('shoes')] },
  fields: [
    { name: 'brand', type: 'text', required: true, maxLength: 60 },
    { name: 'model', type: 'text', required: true, maxLength: 80 },
    { name: 'slug', type: 'text', required: true, unique: true, validate: shoeSlug },
    { name: 'category', type: 'select', required: true, index: true, options: optionsFrom(labelsOf(SHOE_CATEGORIES)) },
    { name: 'description', type: 'textarea', required: true, maxLength: 1000, admin: { description: 'Plain facts: what the shoe is for and how it is built. No prices.' } },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Only a photo the club has the rights to, such as one staff took. Never one copied from a review site or shop.' },
    },
    {
      type: 'collapsible',
      label: 'Specs',
      admin: { description: 'For the current version only, and only figures from a brand page or a lab review. Leave a field empty rather than guess.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'currentVersion', type: 'text', maxLength: 80, admin: { placeholder: 'Novablast 5' } },
            { name: 'support', type: 'select', options: optionsFrom(labelsOf(SHOE_SUPPORT)) },
            { name: 'plate', type: 'select', options: optionsFrom(labelsOf(SHOE_PLATES)) },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'weightGrams', label: "Weight (g, men's US 9)", type: 'number', min: 50, max: 600 },
            { name: 'dropMm', label: 'Drop (mm)', type: 'number', min: 0, max: 20 },
            { name: 'heelStackMm', label: 'Heel stack (mm)', type: 'number', min: 0, max: 60 },
            { name: 'forefootStackMm', label: 'Forefoot stack (mm)', type: 'number', min: 0, max: 60 },
          ],
        },
        { name: 'bestFor', type: 'textarea', maxLength: 300, admin: { description: 'Who and what runs it suits, in a sentence.' } },
      ],
    },
    {
      type: 'collapsible',
      label: 'Price and availability in India',
      admin: { description: 'For the current version. Leave a field empty when unknown; the public site leaves it out.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'mrpInr', label: 'MRP in India (₹)', type: 'number', min: 1, max: 500000, admin: { step: 1, description: 'The printed MRP, not a sale price.' } },
            { ...localDateField('priceCheckedOn'), label: 'MRP checked on' },
            { ...localDateField('releasedOn'), label: 'Released on', admin: { placeholder: 'YYYY-MM-DD', description: 'When this version first went on sale. Within six months counts as a new release.' } },
            { name: 'availableInIndia', label: 'India availability', type: 'select', options: optionsFrom(labelsOf(INDIA_AVAILABILITY)), admin: { description: 'Empty means unknown.' } },
          ],
        },
        {
          name: 'buyLinks',
          type: 'array',
          maxRows: 5,
          labels: { singular: 'Buy link', plural: 'Buy links' },
          admin: { description: "Official sellers only: the brand's India store, Decathlon India, or the brand's Amazon.in store. Links get UTM tags on the site." },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'retailer', type: 'text', required: true, maxLength: 60, admin: { placeholder: 'ASICS India' } },
                httpsUrlField('url', { required: true }),
                { name: 'affiliate', type: 'checkbox', defaultValue: false, admin: { description: 'Tick when ERC earns from this link; it is then marked sponsored.' } },
              ],
            },
          ],
        },
        { ...httpsUrlField('labReviewUrl'), label: 'Lab review link', admin: { description: 'Such as the RunRepeat page for the current version. Shown as "Read the lab review on <publisher>".' } },
      ],
    },
  ],
})
