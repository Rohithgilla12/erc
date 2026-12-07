/**
 * Short hashes of what the publish scripts write, so a script can tell whether live content is still exactly what a
 * file once said. Postgres `jsonb` reorders object keys, so keys are sorted before hashing.
 */
import { createHash } from 'node:crypto'

type ReferenceLike = { title: string; url: string; publisher?: string | null }

const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(record)
        .filter((key) => record[key] !== undefined)
        .sort()
        .map((key) => [key, canonical(record[key])]),
    )
  }
  return value
}

export const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex').slice(0, 32)

/** Title, excerpt, and body: the fields staff edit when they change an article's words. */
export const contentFingerprint = ({ title, excerpt, body }: { title: unknown; excerpt: unknown; body: unknown }) =>
  fingerprint({ title, excerpt, body })

/** An empty publisher is stored as null or left out; both mean the same list. */
export const normalReferences = (references: readonly ReferenceLike[] | null | undefined) =>
  (references ?? []).map(({ title, url, publisher }) => (publisher ? { title, url, publisher } : { title, url }))

export const referencesFingerprint = (references: readonly ReferenceLike[] | null | undefined) => fingerprint(normalReferences(references))

/** Fingerprints of every committed version of each article, from `record-article-history.ts`, keyed by slug. */
export type ArticleHistory = Record<string, { content: string[]; references: string[] }>
