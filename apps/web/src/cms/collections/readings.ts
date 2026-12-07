import { READING_SOURCE_KINDS } from '@erc/domain'

import { httpsUrlField, labelsOf, localDateField, optionsFrom } from '../fields'
import { defineEditorial } from '../kinds'

/**
 * Articles on other sites, shown in Learn as link cards: a title and summary in the club's own words, the publisher,
 * and a link to the original. The article itself is never copied here.
 */
export const Readings = defineEditorial({
  slug: 'readings',
  labels: { singular: 'Reading', plural: 'Reading from the web' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'sourceName', 'sourceKind', 'publishedOn'],
    description: 'Articles on other sites that Learn links to. Write the title and summary yourself; never paste their text.',
  },
  defaultSort: '-createdAt',
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      maxLength: 120,
      admin: { description: 'Our own title for the card, not the article’s headline.' },
    },
    {
      name: 'summary',
      type: 'textarea',
      required: true,
      maxLength: 280,
      admin: { description: 'What a club runner will learn from it, in your own words. Up to 280 characters.' },
    },
    { ...httpsUrlField('url', { required: true }), unique: true, admin: { description: 'The original article. Each link can be listed once.' } },
    { name: 'sourceName', type: 'text', required: true, admin: { description: 'Who published it, such as TrainingPeaks or a coach’s name.' } },
    {
      name: 'sourceKind',
      label: 'Kind of source',
      type: 'select',
      required: true,
      options: optionsFrom(labelsOf(READING_SOURCE_KINDS)),
      admin: { position: 'sidebar' },
    },
    { name: 'topics', type: 'relationship', relationTo: 'topics', hasMany: true, admin: { position: 'sidebar' } },
    { ...localDateField('publishedOn'), admin: { placeholder: 'YYYY-MM-DD', description: 'Optional. When the source published it, if the page says.' } },
    {
      name: 'medical',
      label: 'Health, injury, or nutrition content',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', description: 'Shows a note that this is general information and to check with a coach or doctor.' },
    },
  ],
})
