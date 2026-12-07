/**
 * Brings the references of live Learn articles, and any text softened since, in line with `fixtures/articles/`:
 * `pnpm --filter @erc/web payload run src/scripts/update-article-references.ts`. Safe in production; a second run
 * writes nothing.
 *
 * A live post is written only when staff have not edited it since a script published it: its title, excerpt, and body
 * must match its file now or a committed earlier version of it (`fixtures/article-history.json`), and so must its
 * references. Anything else is skipped and printed for staff, as is a post with a revision in progress. Posts that are
 * not live are left to `publish-articles.ts`.
 */
import { readFileSync } from 'node:fs'

import config from '@payload-config'
import { mayAct, type EditorialState } from '@erc/domain'
import { getPayload } from 'payload'

import { collectionTag, refreshRunningSite } from '@/cms/revalidate'

import { contentFingerprint, fingerprint, normalReferences, referencesFingerprint, type ArticleHistory } from './fixtures/fingerprint'
import { ARTICLES } from './fixtures/articles'
import { seedStaffAccount } from './staff-account'

const history = JSON.parse(readFileSync(new URL('./fixtures/article-history.json', import.meta.url), 'utf8')) as ArticleHistory

const payload = await getPayload({ config })
const user = await seedStaffAccount(payload, 'content-seed@erc.invalid', 'editor')
if (!mayAct(user.role, 'publish')) throw new Error(`content-seed@erc.invalid is a ${user.role}, which cannot publish; make it an editor`)

// A fresh context per call: Payload keeps the object it is given as the request's context and hooks write to it.
const asEditor = () => ({ user, overrideAccess: false, context: { skipRevalidation: true } })

const TEXT_FIELDS = ['title', 'excerpt', 'body'] as const

let changed = 0
let skipped = 0

for (const article of ARTICLES) {
  const label = `post ${article.slug}`
  const found = (
    await payload.find({ collection: 'posts', where: { slug: { equals: article.slug } }, draft: true, depth: 0, limit: 1, pagination: false, ...asEditor() })
  ).docs[0]
  const state = found?.workflow as EditorialState | undefined
  if (!found || state?.live.kind !== 'published') {
    console.log(`${label}: not live; publish-articles.ts publishes it`)
    continue
  }
  if (state.revision.kind !== 'none') {
    console.log(`${label}: SKIPPED: staff have a ${state.revision.kind} revision in progress; left for staff`)
    skipped++
    continue
  }

  // The main row is what readers see; the draft read above may be a newer version.
  const live = await payload.findByID({ collection: 'posts', id: found.id, depth: 0, ...asEditor() })
  const known = history[article.slug] ?? { content: [], references: [] }
  const textDiffers = contentFingerprint(live) !== contentFingerprint(article)
  const referencesDiffer = referencesFingerprint(live.references) !== referencesFingerprint(article.references)

  if (!textDiffers && !referencesDiffer) {
    console.log(`${label}: matches its file`)
    continue
  }
  if (textDiffers && !known.content.includes(contentFingerprint(live))) {
    const fields = TEXT_FIELDS.filter((field) => fingerprint(live[field]) !== fingerprint(article[field]))
    console.log(`${label}: SKIPPED: ${fields.join(', ')} edited since a script published it; left for staff`)
    skipped++
    continue
  }
  if (referencesDiffer && !known.references.includes(referencesFingerprint(live.references))) {
    console.log(`${label}: SKIPPED: references edited since a script published them; left for staff`)
    skipped++
    continue
  }

  const data = {
    ...(textDiffers ? { title: article.title, excerpt: article.excerpt, body: article.body } : {}),
    ...(referencesDiffer ? { references: normalReferences(article.references) } : {}),
    _status: 'published' as const,
  }
  await payload.update({ collection: 'posts', id: found.id, data, ...asEditor() })
  changed++
  console.log(`${label}: updated ${[textDiffers ? 'text' : '', referencesDiffer ? 'references' : ''].filter(Boolean).join(' and ')}`)
}

console.log(`\n${changed} updated, ${skipped} skipped for staff`)
if (changed) await refreshRunningSite(payload, (['posts'] as const).map(collectionTag))
process.exit(0)
