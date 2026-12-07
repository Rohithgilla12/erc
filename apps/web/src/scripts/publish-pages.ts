/**
 * Publishes the club's Home, About, Coaching and Contact pages: `pnpm payload run src/scripts/publish-pages.ts`.
 * Safe to run in production. Each page is matched by slug and written only when it is missing, still holds the
 * placeholder copy from seed-pages.ts, or already holds exactly what this script writes. A page staff have edited is
 * left alone and named in the output. Coach cards list whichever coaches are already published; the script never
 * creates people.
 */
import config from '@payload-config'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'

import { CLUB } from '@/app/(frontend)/site-nav'
import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { seedStaffAccount } from './staff-account'

type PageData = RequiredDataFromCollectionSlug<'pages'>
type Layout = PageData['layout']
type Slug = 'home' | 'about' | 'coaching' | 'contact'

/** A run of plain text, or a link given as [text, href]. */
type Inline = string | readonly [string, string]

const node = { version: 1, direction: 'ltr' as const, format: '' as const, indent: 0 }
const text = (value: string) => ({ type: 'text', version: 1, text: value, detail: 0, format: 0, mode: 'normal', style: '' })
const inline = (part: Inline) =>
  typeof part === 'string'
    ? text(part)
    : { ...node, type: 'link', version: 3, fields: { linkType: 'custom', newTab: false, url: part[1] }, children: [text(part[0])] }
const paragraph = (...parts: Inline[]) => ({ ...node, type: 'paragraph', textFormat: 0, children: parts.map(inline) })
const heading = (value: string) => ({ ...node, type: 'heading', tag: 'h2', children: [text(value)] })
type RichTextValue = Extract<Layout[number], { blockType: 'richText' }>['body']
const richText = (...children: object[]) => ({ root: { ...node, type: 'root', children } }) as RichTextValue
const prose = (...paragraphs: Inline[][]) => richText(...paragraphs.map((parts) => paragraph(...parts)))

const COACHING_ENQUIRY = '/contact?topic=coaching#enquiry'
const INSTAGRAM_HANDLE = `@${new URL(CLUB.instagramUrl).pathname.replaceAll('/', '')}`

const coachGridOf = (coaches: readonly number[]): Layout =>
  coaches.length > 0 ? [{ blockType: 'coachGrid', heading: 'Our coaches', coaches: [...coaches] }] : []

/** What this script publishes. `coaches` are the ids of published coaches, in the order the cards show them. */
const clubPages = (coaches: readonly number[]): Record<Slug, PageData> => ({
  home: {
    slug: 'home',
    title: 'Home',
    layout: [
      {
        blockType: 'hero',
        heading: CLUB.tagline,
        body: `${CLUB.name} is a running community led by certified coaches. Find a race, read what other runners think of their shoes and races, and train with a coach who knows you.`,
        primary: { label: 'Find a race', href: '/races' },
        secondary: { label: 'How coaching works', href: '/coaching' },
      },
      {
        blockType: 'richText',
        body: richText(
          heading('Coached by people'),
          paragraph('ERC is built around human coaching. Our coaches are certified, and they are the heart of what the club offers.'),
          paragraph(
            'A coach guides you before, during, and after your runs, and reviews your training with you as you go. We do not offer AI-only coaching, and we encourage runners not to rely on it.',
          ),
          heading('Something for every runner'),
          paragraph(
            'Look up races on the ',
            ['race calendar', '/races'],
            ' and see which are nearest your city. Read ',
            ['shoe reviews', '/shoes'],
            ' and race reviews written by members, ask questions about a race before you enter, and keep up with ',
            ['club news', '/news'],
            '.',
          ),
        ),
      },
      { blockType: 'featuredRaces', heading: 'Upcoming races', count: 3 },
      { blockType: 'latestPosts', heading: 'Latest articles', count: 3 },
      { blockType: 'featuredPlans', heading: 'Training plans', count: 3 },
      {
        blockType: 'callToAction',
        heading: 'Train with a coach',
        body: 'Tell us where your running is now and what you are training for, and a coach will reply by email.',
        link: { label: 'Ask about coaching', href: COACHING_ENQUIRY },
      },
    ],
  },
  about: {
    slug: 'about',
    title: 'About',
    layout: [
      {
        blockType: 'hero',
        heading: `About ${CLUB.name}`,
        body: 'A running club built around certified human coaches, and a home for runners, coaches, and anyone who follows the sport.',
        primary: { label: 'How coaching works', href: '/coaching' },
        secondary: { label: 'Contact us', href: '/contact' },
      },
      {
        blockType: 'richText',
        body: richText(
          heading('Coached by people, not by AI'),
          paragraph('ERC is led by human coaching. Every athlete who trains with the club works with a certified coach, and those coaches are the core of the club.'),
          paragraph(
            'We do not offer AI-only coaching, and we encourage runners not to rely on it. A coach can ask how you slept, notice when something is not right, and change the plan. We think that matters for your safety as much as for your running.',
          ),
          heading('Who ERC is for'),
          paragraph('Runners who want structure and someone in their corner.'),
          paragraph('Coaches who want a clear way to guide their athletes and review their training.'),
          paragraph('Running enthusiasts who like to talk about shoes, races, and training.'),
          paragraph('And anyone who drops in for the news, the reviews, and the articles.'),
          heading('What you can do here'),
          paragraph(
            'Browse the ',
            ['race calendar', '/races'],
            ' and find the races nearest your city. Read and write ',
            ['shoe reviews', '/shoes'],
            ' and race reviews. Ask a question about a race and hear from runners and coaches who know it. Follow ',
            ['club news', '/news'],
            '.',
          ),
          paragraph(`Our motto is simple: ${CLUB.motto}`),
        ),
      },
      ...coachGridOf(coaches),
    ],
  },
  coaching: {
    slug: 'coaching',
    title: 'Coaching',
    layout: [
      {
        blockType: 'hero',
        heading: 'Coaching',
        body: 'Train with a certified coach who gets to know your running, your goals, and your health. Coaching at ERC is led by people, not by AI.',
        primary: { label: 'Ask about coaching', href: COACHING_ENQUIRY },
        secondary: { label: 'See upcoming races', href: '/races' },
      },
      {
        blockType: 'richText',
        body: richText(
          heading('How coaching works'),
          paragraph(
            'Start with your intake. When you join, you answer a short questionnaire about your age, any heart or other health conditions, your goal, your recent 5K and 10K times, the events you have run, your sleep, any medications, and how you eat. It takes about five minutes.',
          ),
          paragraph(
            'The intake is for assessment only. It helps a coach understand where you are starting from, and it is not medical or training advice. You choose whether to share it with your coach, and you can change or delete it at any time.',
          ),
          paragraph('Choose a coach. Once you are signed in, you can ask one of the club’s coaches to take you on.'),
          paragraph(
            'Train, check in, and review. Your coach guides you before, during, and after your runs. You check in on how your training went, your coach reviews it with you, and the plan changes when it needs to.',
          ),
          heading('Why a human coach'),
          paragraph(
            'We do not offer AI-only coaching, and we do not recommend it. A coach who knows your history can spot warning signs, ask the right questions, and hold you back when you need it. We think that is the safer way to train.',
          ),
        ),
      },
      ...coachGridOf(coaches),
      {
        blockType: 'faq',
        heading: 'Questions about coaching',
        items: [
          {
            question: 'Is the coaching done by AI?',
            answer: prose(['No. Every athlete works with a certified human coach. We discourage AI-only coaching because we think a person who knows you is safer.']),
          },
          {
            question: 'Do I need to be fast to join?',
            answer: prose(['No. Coaching starts from where your running is now. Your intake tells your coach your recent times and your goal, whatever they are.']),
          },
          {
            question: 'What does the intake ask, and who sees it?',
            answer: prose(
              ['It asks about your age, your health, including any heart conditions, your goal, your recent 5K and 10K times, the events you have run, your sleep, any medications, and your nutrition.'],
              ['It is for assessment only, not advice. Your coach sees it only if you choose to share it.'],
            ),
          },
          {
            question: 'How do I start?',
            answer: prose([
              'Send a ',
              ['coaching enquiry', COACHING_ENQUIRY],
              ' and tell us where your running is now and what you are training for. A coach will reply by email.',
            ]),
          },
        ],
      },
    ],
  },
  contact: {
    slug: 'contact',
    title: 'Contact',
    layout: [
      {
        blockType: 'hero',
        heading: 'Contact us',
        body: 'Ask about coaching, a race, or working with the club. Use the form below and we will reply by email.',
      },
      {
        blockType: 'faq',
        heading: 'Before you write',
        items: [
          {
            question: 'How do I ask about coaching?',
            answer: prose(['Choose Coaching as the topic, and tell us where your running is now and what you are training for. A coach will reply by email.']),
          },
          {
            question: 'I have a question about a race.',
            answer: prose([
              'Open the race on the ',
              ['race calendar', '/races'],
              ' and ask it there, where runners and coaches who know the race can answer.',
            ]),
          },
          {
            question: 'Can I list a race on the calendar?',
            answer: prose(['Choose Race listing as the topic, and include the race name, date, place, and a link to the official race page. We check the details before a race appears on the calendar.']),
          },
          {
            question: 'Can we work with the club?',
            answer: prose(['Choose Partnership as the topic and tell us what you have in mind.']),
          },
          {
            question: 'Where else can I find ERC?',
            answer: prose(['We share club news on Instagram at ', [INSTAGRAM_HANDLE, CLUB.instagramUrl], '.']),
          },
        ],
      },
    ],
  },
})

/** The placeholder pages seed-pages.ts publishes, kept word for word so this script can recognise and replace them. */
const placeholderPages = (coaches: readonly number[]): Record<Slug, PageData> => {
  const placeholder = 'Placeholder: the club’s answer goes here.'
  const coachGrid: Layout = coaches.length > 0 ? [{ blockType: 'coachGrid', heading: 'Our coaches', coaches: [...coaches] }] : []
  return {
    home: {
      slug: 'home',
      title: 'Home',
      layout: [
        {
          blockType: 'hero',
          heading: CLUB.tagline,
          body: CLUB.description,
          primary: { label: 'See upcoming races', href: '/races' },
          secondary: { label: 'Coaching', href: '/coaching' },
        },
        { blockType: 'featuredRaces', heading: 'Upcoming races', count: 3 },
        { blockType: 'latestPosts', heading: 'Latest articles', count: 3 },
        { blockType: 'featuredPlans', heading: 'Training plans', count: 3 },
        { blockType: 'richText', body: prose(['Placeholder: a short introduction to the club, its runs and its runners goes here.']) },
        {
          blockType: 'callToAction',
          heading: 'Train with a coach',
          body: 'Placeholder: one or two sentences on what coaching with the club involves.',
          link: { label: 'Ask about coaching', href: COACHING_ENQUIRY },
        },
      ],
    },
    about: {
      slug: 'about',
      title: 'About',
      layout: [
        {
          blockType: 'hero',
          heading: `About ${CLUB.name}`,
          body: CLUB.description,
          primary: { label: 'See upcoming races', href: '/races' },
          secondary: { label: 'Contact us', href: '/contact' },
        },
        {
          blockType: 'richText',
          body: prose(
            ['Placeholder: the story of the club, where and when it runs, and who it is for.'],
            ['Placeholder: a second paragraph on the club’s values and how new runners can join in.'],
          ),
        },
        ...coachGrid,
      ],
    },
    coaching: {
      slug: 'coaching',
      title: 'Coaching',
      layout: [
        {
          blockType: 'hero',
          heading: 'Coaching',
          body: 'Placeholder: who the coaching is for, from first 5K to first ultra.',
          primary: { label: 'Ask about coaching', href: COACHING_ENQUIRY },
          secondary: { label: 'See upcoming races', href: '/races' },
        },
        { blockType: 'richText', body: prose(['Placeholder: how coaching works, what a training week looks like, and how progress is reviewed.']) },
        ...coachGrid,
        {
          blockType: 'faq',
          heading: 'Questions about coaching',
          items: [
            { question: 'Do I need to be fast to join?', answer: prose([placeholder]) },
            { question: 'How do sessions work?', answer: prose([placeholder]) },
            { question: 'What does coaching cost?', answer: prose([placeholder]) },
          ],
        },
      ],
    },
    contact: {
      slug: 'contact',
      title: 'Contact',
      layout: [
        { blockType: 'hero', heading: 'Contact us', body: 'Placeholder: what to write to the club about, and when to expect a reply.' },
        {
          blockType: 'faq',
          heading: 'Before you write',
          items: [
            { question: 'Can I list a race on the calendar?', answer: prose([placeholder]) },
            { question: 'Do you work with sponsors?', answer: prose([placeholder]) },
          ],
        },
      ],
    },
  }
}

/**
 * The content of a page for comparison: Payload adds row ids, block names, empty groups and null fields on save,
 * none of which an editor writes, so they are dropped on both sides.
 */
const comparable = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(comparable)
  if (value === null || typeof value !== 'object') return value
  const entries = Object.entries(value)
    .filter(([key]) => key !== 'id' && key !== 'blockName')
    .map(([key, child]) => [key, comparable(child)] as const)
    .filter(([, child]) => child !== null && child !== undefined && !(typeof child === 'object' && !Array.isArray(child) && Object.keys(child).length === 0))
    .sort(([a], [b]) => a.localeCompare(b))
  return Object.fromEntries(entries)
}

// Payload saves an unset search group with noindex off, so both sides start from that.
const contentOf = (page: { title: string; layout: unknown; seo?: object | null }) =>
  JSON.stringify(comparable({ title: page.title, layout: page.layout, seo: { noindex: false, ...page.seo } }))

/** The coach ids in a page's coach cards, so a page written when other coaches were published still matches its own output. */
const coachesIn = (layout: Layout): number[] =>
  layout.flatMap((block) =>
    block.blockType === 'coachGrid' ? block.coaches.map((coach) => (typeof coach === 'number' ? coach : coach.id)) : [],
  )

const payload = await getPayload({ config })

const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
const context = { skipRevalidation: true }

const publishedCoaches = await payload.find({ collection: 'coaches', overrideAccess: false, depth: 0, limit: 6, sort: 'name', pagination: false })
const coachIds = publishedCoaches.docs.map((coach) => coach.id)
const wanted = clubPages(coachIds)

const pathOf = (slug: Slug) => (slug === 'home' ? '/' : `/${slug}`)
let wrote = 0

for (const slug of Object.keys(wanted) as Slug[]) {
  const data = wanted[slug]
  const write = { data: { ...data, _status: 'published' as const }, user, overrideAccess: false, context }
  // draft: true reads the newest version, so an unpublished staff draft counts as an edit.
  const { docs } = await payload.find({ collection: 'pages', where: { slug: { equals: slug } }, draft: true, depth: 0, limit: 1, pagination: false })
  const existing = docs[0]

  if (!existing) {
    await payload.create({ collection: 'pages', ...write })
    wrote++
    console.log(`Created and published ${pathOf(slug)}`)
    continue
  }

  const current = contentOf(existing)
  const ownCoaches = coachesIn(existing.layout)
  const isOurs = current === contentOf(clubPages(ownCoaches)[slug])
  const isPlaceholder = current === contentOf(placeholderPages(ownCoaches)[slug])

  if (current === contentOf(data) && existing._status === 'published') {
    console.log(`Unchanged ${pathOf(slug)}: already published with this copy`)
  } else if (isOurs || isPlaceholder) {
    await payload.update({ collection: 'pages', id: existing.id, ...write })
    wrote++
    console.log(`${isPlaceholder ? 'Replaced the placeholder and published' : 'Updated and published'} ${pathOf(slug)}`)
  } else {
    console.log(`Skipped ${pathOf(slug)}: staff have edited it (page ${existing.id}, updated ${existing.updatedAt}); left as it is`)
  }
}

if (wrote > 0) await refreshRunningSite(payload, [collectionTag('pages')])
console.log(`Wrote ${wrote} of ${Object.keys(wanted).length} pages`)
process.exit(0)
