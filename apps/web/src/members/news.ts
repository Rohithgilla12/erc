import { sql } from '@payloadcms/db-postgres/drizzle'
import type { MyNewsActivity, MyNewsComment, NewsLikeView, ProfileModeration } from '@erc/contract'
import { err, NEWS_COMMENTS_PER_HOUR, ok, type Id, type MemberId, type NewsCommentDraft, type NewsLike, type Result } from '@erc/domain'
import type { Payload } from 'payload'

import { withXactLock } from '@/content/xact-lock'

import { instantOf } from './session'

export type NewsRefusal = 'no_news' | 'too_many'

const rowsOf = async <T>(payload: Payload, query: ReturnType<typeof sql>) => (await payload.db.drizzle.execute(query)).rows as T[]

/** Members like and comment on what the public can read: a draft or an unpublished item is "no news". */
async function publishedSlug(payload: Payload, news: Id<'news'>): Promise<string | null> {
  const [row] = await rowsOf<{ slug: string }>(payload, sql`SELECT slug FROM news WHERE id = ${news} AND _status = 'published'`)
  return row?.slug ?? null
}

const likeCount = async (payload: Payload, news: Id<'news'>) =>
  (await rowsOf<{ n: number }>(payload, sql`SELECT count(*)::int AS n FROM news_likes WHERE news_id = ${news}`))[0]?.n ?? 0

/**
 * Sets the member's like to what they asked for. The primary key holds one like per member per item, so a repeated or
 * concurrent request leaves exactly one.
 */
export async function setNewsLike(payload: Payload, member: MemberId, { news, liked }: NewsLike): Promise<Result<NewsLikeView, 'no_news'>> {
  if (!(await publishedSlug(payload, news))) return err('no_news')
  await payload.db.drizzle.execute(
    liked
      ? sql`INSERT INTO news_likes (news_id, member_id) VALUES (${news}, ${member}) ON CONFLICT DO NOTHING`
      : sql`DELETE FROM news_likes WHERE news_id = ${news} AND member_id = ${member}`,
  )
  return ok({ news, liked, count: await likeCount(payload, news) })
}

type CommentRow = { id: number; news_id: number; slug: string; text: string; moderation_state: ProfileModeration['state']; moderation_reason: string | null; submitted_at: Date | string }

const commentOf = (row: CommentRow): MyNewsComment => ({
  id: row.id as Id<'newsComments'>,
  news: { id: row.news_id, path: `/news/${row.slug}` },
  text: row.text,
  moderation: row.moderation_state === 'rejected' ? { state: 'rejected', reason: row.moderation_reason ?? '' } : { state: row.moderation_state },
  submittedAt: instantOf(row.submitted_at),
})

const commentsWhere = (payload: Payload, condition: ReturnType<typeof sql>) =>
  rowsOf<CommentRow>(
    payload,
    sql`
      SELECT c.id, c.news_id, n.slug, c.text, c.moderation_state, c.moderation_reason, coalesce(c.moderation_submitted_at, c.created_at) AS submitted_at
      FROM news_comments c JOIN news n ON n.id = c.news_id
      WHERE ${condition}
      ORDER BY c.created_at DESC, c.id DESC`,
  )

/**
 * A comment goes in as submitted and shows only once staff approve it. The hourly count and the new row are written
 * under one lock per member, so a burst of requests cannot all count under the limit.
 */
export async function commentOnNews(payload: Payload, member: MemberId, draft: NewsCommentDraft): Promise<Result<MyNewsComment, NewsRefusal>> {
  if (!(await publishedSlug(payload, draft.news))) return err('no_news')
  const created = await withXactLock(payload, `news-comments:${member}`, async (req, db) => {
    const { rows } = await db.execute(sql`SELECT count(*)::int AS n FROM news_comments WHERE member_id = ${member} AND created_at > now() - interval '1 hour'`)
    if (((rows[0] as { n: number } | undefined)?.n ?? 0) >= NEWS_COMMENTS_PER_HOUR) return null
    return payload.create({ collection: 'newsComments', overrideAccess: true, req, data: { news: draft.news, member, text: draft.text, moderation: { state: 'submitted' } } })
  })
  if (!created) return err('too_many')
  const [row] = await commentsWhere(payload, sql`c.id = ${created.id}`)
  if (!row) throw new Error(`News comment ${created.id} vanished after it was written`)
  return ok(commentOf(row))
}

/** The member's like on one item and every comment they have left on it, whatever staff decided. */
export async function myNewsActivity(payload: Payload, member: MemberId, news: Id<'news'>): Promise<MyNewsActivity> {
  const [liked] = await rowsOf<{ yes: boolean }>(payload, sql`SELECT EXISTS (SELECT 1 FROM news_likes WHERE news_id = ${news} AND member_id = ${member}) AS yes`)
  const comments = await commentsWhere(payload, sql`c.member_id = ${member} AND c.news_id = ${news}`)
  return { liked: liked?.yes ?? false, comments: comments.map(commentOf) }
}
