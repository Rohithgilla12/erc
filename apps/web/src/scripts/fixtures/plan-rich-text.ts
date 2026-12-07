import type { TrainingPlan } from '@/payload-types'

import type { PdfBlock } from './plan-pdf'

type RichText = TrainingPlan['overview']

const block = { version: 1, direction: 'ltr' as const, format: '' as const, indent: 0 }
const text = (value: string) => ({ type: 'text', version: 1, text: value, format: 0, style: '', mode: 'normal', detail: 0 })

/** The plan blocks as the Lexical rich text stored on a training plan. */
export const planRichText = (blocks: readonly PdfBlock[]): RichText => ({
  root: {
    ...block,
    type: 'root',
    children: blocks.map((item) => {
      switch (item.kind) {
        case 'heading':
          return { ...block, type: 'heading', tag: 'h3', children: [text(item.text)] }
        case 'paragraph':
          return { ...block, type: 'paragraph', textFormat: 0, children: [text(item.text)] }
        case 'list':
          return {
            ...block,
            type: 'list',
            listType: 'bullet',
            tag: 'ul',
            start: 1,
            children: item.items.map((entry, index) => ({ ...block, type: 'listitem', value: index + 1, children: [text(entry)] })),
          }
      }
    }),
  },
})
