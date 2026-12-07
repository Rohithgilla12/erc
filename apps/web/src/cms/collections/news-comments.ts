import { NEWS_COMMENT_MAX } from '@erc/domain'

import { defineRecord } from '../kinds'

import { askedBy } from './claims'
import { writtenBy } from './reviews'

/**
 * A member's comment on a news item. Members write through `src/members/news.ts`; staff approve one to show it on the
 * item's page, or reject it with a reason the member sees, and never rewrite what the member said.
 */
export const NewsComments = defineRecord({
  slug: 'newsComments',
  visibility: 'moderated',
  labels: { singular: 'News comment', plural: 'News comments' },
  defaultSort: '-createdAt',
  access: { create: () => false },
  admin: {
    useAsTitle: 'text',
    defaultColumns: ['text', 'news', 'moderation.state', 'createdAt'],
    description: 'Comments members leave on news items. Approve to show one under its item.',
  },
  fields: [
    { name: 'news', type: 'relationship', relationTo: 'news', required: true, index: true, ...askedBy },
    writtenBy,
    { name: 'text', label: 'Comment', type: 'textarea', required: true, maxLength: NEWS_COMMENT_MAX, ...askedBy },
  ],
})
