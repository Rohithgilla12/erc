/**
 * Publishes the Learn articles in `fixtures/articles/` and the topics they name:
 * `pnpm --filter @erc/web payload run src/scripts/publish-articles.ts`. Safe to run against production.
 *
 * Everything is matched by slug. A missing topic or post is created and published; one that exists but has never been
 * published (such as a draft `seed-articles.ts` left in review) is published with its file's content, keeping any
 * authors staff already chose. Anything already live is never written: a live topic is used as it is, and a live post
 * whose content differs from its file is skipped and named, so staff edits survive. A second run writes nothing.
 * Posts are bylined to the shared ERC Coaching Team record, never an invented person.
 */
import { isDeepStrictEqual } from 'node:util'

import config from '@payload-config'
import { mayAct, type EditorialState } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { editorialCoach } from './editorial-coach'
import { ARTICLE_TOPICS, ARTICLES, type Article, type Reference } from './fixtures/articles'
import { seedStaffAccount } from './staff-account'

const payload = await getPayload({ config })

const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
if (!mayAct(user.role, 'publish')) throw new Error(`content-seed@erc.invalid is a ${user.role}, which cannot publish; make it an editor`)

// One refresh at the end instead of one per document.
const asEditor = { user, overrideAccess: false, context: { skipRevalidation: true } }
const publish = { _status: 'published' as const }

const latest = async <S extends 'topics' | 'posts'>(collection: S, slug: string) =>
  (await payload.find({ collection, where: { slug: { equals: slug } }, draft: true, depth: 0, limit: 1, pagination: false, ...asEditor })).docs[0]

const isLive = (doc: { workflow?: unknown }) => (doc.workflow as EditorialState).live.kind === 'published'

let changed = 0

const coach = await editorialCoach(payload, user)

const topicIds = new Map<string, number>()
for (const { slug, title, description, order } of ARTICLE_TOPICS) {
  const existing = await latest('topics', slug)
  if (existing && isLive(existing)) {
    topicIds.set(slug, existing.id)
    console.log(`topic ${slug}: already live, left as it is`)
    continue
  }
  const data = { slug, title, description, order, ...publish }
  const doc = existing
    ? await payload.update({ collection: 'topics', id: existing.id, data, ...asEditor })
    : await payload.create({ collection: 'topics', data, ...asEditor })
  topicIds.set(slug, doc.id)
  changed++
  console.log(`topic ${slug}: ${existing ? 'published' : 'created and published'}`)
}

const referencesOf = (references: readonly { title: string; url: string; publisher?: string | null }[] | null | undefined): Reference[] =>
  (references ?? []).map(({ title, url, publisher }) => (publisher ? { title, url, publisher } : { title, url }))

const contentOf = (article: Article) => ({
  title: article.title,
  slug: article.slug,
  excerpt: article.excerpt,
  topics: article.topics.map((slug) => topicIds.get(slug)!),
  body: article.body,
  references: referencesOf(article.references),
})

type Content = ReturnType<typeof contentOf>

// Postgres `jsonb` reorders object keys, so fields are compared by value, not by their serialised text.
const differences = (live: Partial<Record<keyof Content, unknown>>, wanted: Content) =>
  (Object.keys(wanted) as (keyof Content)[]).filter((field) =>
    field === 'references'
      ? !isDeepStrictEqual(referencesOf(live.references as Reference[] | undefined), wanted.references)
      : !isDeepStrictEqual(live[field], wanted[field]),
  )

for (const article of ARTICLES) {
  const wanted = contentOf(article)
  const existing = await latest('posts', article.slug)
  let outcome: string
  if (!existing) {
    await payload.create({ collection: 'posts', data: { ...wanted, authors: [coach.id], ...publish }, ...asEditor })
    outcome = 'created and published'
    changed++
  } else if (isLive(existing)) {
    // The draft read above may be a pending revision; the main row is what readers see.
    const live = await payload.findByID({ collection: 'posts', id: existing.id, depth: 0, ...asEditor })
    const differing = differences(live, wanted)
    outcome = differing.length
      ? `SKIPPED: already published and differs from its file (${differing.join(', ')}); left for staff`
      : 'already published, matches its file'
  } else {
    const authors = (existing.authors ?? []).map((author) => (typeof author === 'number' ? author : author.id))
    await payload.update({
      collection: 'posts',
      id: existing.id,
      data: { ...wanted, authors: authors.length ? authors : [coach.id], ...publish },
      ...asEditor,
    })
    outcome = 'published'
    changed++
  }
  console.log(`post ${article.slug}: ${outcome}`)
}

console.log(changed ? `\n${changed} documents published` : '\nNothing to publish')
if (changed) await refreshRunningSite(payload, (['coaches', 'topics', 'posts'] as const).map(collectionTag))
process.exit(0)
