/**
 * Records a fingerprint of every committed version of every Learn article, and of the file on disk, in
 * `fixtures/article-history.json`: `node --experimental-strip-types apps/web/src/scripts/record-article-history.ts`.
 * Run it and commit the result with any change to an article; `update-article-references.ts` reads it to tell a post
 * that still matches an earlier file from one that staff have edited. It needs git, not a database.
 */
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

import { contentFingerprint, referencesFingerprint, type ArticleHistory } from './fixtures/fingerprint.ts'
import { parseArticle } from './fixtures/articles.ts'

const fixtures = join(import.meta.dirname, 'fixtures')
const articles = join(fixtures, 'articles')
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: articles, encoding: 'utf8' }).trim()
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })

const history: ArticleHistory = {}
const add = (slug: string, field: 'content' | 'references', value: string) => {
  const entry = (history[slug] ??= { content: [], references: [] })
  if (!entry[field].includes(value)) entry[field].push(value)
}

for (const name of readdirSync(articles).filter((file) => file.endsWith('.md')).sort()) {
  const path = relative(root, join(articles, name))
  const commits = git('log', '--format=%H', '--', path).split('\n').filter(Boolean)
  // The file on disk last, so the version about to be committed is known too.
  const versions = [...commits.reverse().map((commit) => git('show', `${commit}:${path}`)), readFileSync(join(articles, name), 'utf8')]
  for (const source of versions) {
    const article = parseArticle(source, name)
    add(article.slug, 'content', contentFingerprint(article))
    add(article.slug, 'references', referencesFingerprint(article.references))
  }
}

writeFileSync(join(fixtures, 'article-history.json'), `${JSON.stringify(history, null, 2)}\n`)
console.log(`Recorded ${Object.keys(history).length} articles`)
