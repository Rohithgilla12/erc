import { isFeedTitle, isGoogleNewsUrl, NEWS_CATEGORIES } from '@erc/domain'
import type { GroupField, TextField, TextFieldSingleValidation } from 'payload'
import { text } from 'payload/shared'

import { isStaff } from '../access'
import { slugField } from '../editorial-fields'
import { httpsUrlField, labelsOf, localDateField, optionsFrom } from '../fields'
import { defineEditorial } from '../kinds'

type IngestData = { ingest?: { originalTitle?: string | null } | null }

const sourceUrl = httpsUrlField('sourceUrl', { required: true })

/**
 * Drafts skip validation, so these run only when an item is published: an item the feed ingest filed cannot go live
 * with the feed's own headline or with a Google News redirect in place of the story's address.
 */
const ownHeadline: TextFieldSingleValidation = (value, args) => {
  const original = (args.data as IngestData).ingest?.originalTitle
  if (value && original && isFeedTitle(value, original)) return 'Write the headline in the club’s own words; this is still the feed’s title.'
  return text(value, args)
}

const storyAddress: TextFieldSingleValidation = async (value, args) => {
  const base = await (sourceUrl.validate as TextFieldSingleValidation)(value, args)
  if (base !== true) return base
  return value && isGoogleNewsUrl(value) ? 'Link the original story, not Google News. Open the link and copy the publisher’s address.' : true
}

/** Written by the feed ingest when it files a draft; staff read it but cannot change it. */
const ingestField: GroupField = {
  name: 'ingest',
  label: 'From a feed',
  type: 'group',
  access: { read: isStaff, update: () => false },
  admin: {
    position: 'sidebar',
    readOnly: true,
    condition: (data) => Boolean((data as IngestData).ingest?.originalTitle),
    description:
      'Filed by the news ingest. Before publishing, write the headline and summary in your own words, check the facts and the date at the source, and replace a Google News link with the story’s own address.',
  },
  fields: [
    { name: 'feed', type: 'text' },
    { name: 'originalTitle', label: 'Title in the feed', type: 'text' },
    { name: 'fetchedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
  ],
}

/** Staff-curated pointers to running news elsewhere: a headline and a summary in the club's words, and the source. */
export const News = defineEditorial({
  slug: 'news',
  labels: { singular: 'News item', plural: 'News' },
  admin: {
    useAsTitle: 'headline',
    defaultColumns: ['headline', 'category', 'sourceName', 'publishedOn'],
    description: 'Drafts filed by the feed ingest have no summary yet and cannot be published until someone writes one.',
  },
  defaultSort: '-publishedOn',
  fields: [
    { name: 'headline', type: 'text', required: true, maxLength: 120, validate: ownHeadline } satisfies TextField,
    slugField({ from: 'headline' }),
    {
      name: 'summary',
      type: 'textarea',
      required: true,
      maxLength: 280,
      admin: { description: 'What happened and why a club runner should care, in your own words. Up to 280 characters. Required before publishing.' },
    },
    {
      name: 'category',
      type: 'select',
      options: optionsFrom(labelsOf(NEWS_CATEGORIES)),
      index: true,
      admin: { position: 'sidebar', description: 'Where it shows on /news. Gear is new shoes and kit; official notices are from AFI, SAI, the ministry, or a state sports body.' },
    },
    { name: 'sourceUrl', type: 'text', required: true, admin: sourceUrl.admin, validate: storyAddress },
    { name: 'sourceName', type: 'text', required: true, admin: { description: 'Who published it, such as the organiser or a newspaper.' } },
    {
      name: 'relatedRace',
      type: 'relationship',
      relationTo: 'races',
      admin: { position: 'sidebar', description: 'Optional. The race this item is about.' },
    },
    localDateField('publishedOn', { required: true, index: true }),
    ingestField,
  ],
})
