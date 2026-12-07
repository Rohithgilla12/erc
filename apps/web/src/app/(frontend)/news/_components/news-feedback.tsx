import type { MyNewsActivity } from '@erc/contract'
import type { Id } from '@erc/domain'
import React, { cache } from 'react'

import { getNewsComments, newsLikeCount, newsPath, type NewsCommentAuthor, type NewsItem } from '@/content/news'
import { currentCaller, run, signInOpen } from '@/members/run'
import { absoluteUrl } from '@/site-config'

import { CommentForm, LikeButton, LikeCount, ShareNews } from './news-social'

import '../../me/members.css'
import '../../_feedback/feedback.css'

const clubDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const dayOf = (instant: string) => clubDay.format(new Date(instant))

/** The signed-in member's like and comments on this item, read once per request; null for everyone else. */
const myActivity = cache(async (news: Id<'news'>): Promise<MyNewsActivity | null> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') return null
  const reply = await run('myNewsActivity', caller, { news })
  return reply.ok ? reply.data : null
})

/** Like and share, under the link to the story. */
export async function NewsActions({ item }: { item: NewsItem }) {
  const [count, mine] = await Promise.all([newsLikeCount(item.id), myActivity(item.id)])
  return (
    <div className="news-actions">
      {mine ? <LikeButton news={item.id} slug={item.slug} initial={{ liked: mine.liked, count }} /> : <LikeCount count={count} signIn={signInOpen()} />}
      <ShareNews url={absoluteUrl(newsPath(item))} title={item.headline} slug={item.slug} />
    </div>
  )
}

function Author({ author }: { author: NewsCommentAuthor }) {
  return author.path ? <a href={author.path}>{author.name}</a> : <>{author.name}</>
}

function Paragraphs({ text }: { text: string }) {
  return text.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)
}

/** Approved comments in the order they were written, the member's own still waiting, and the form to add one. */
export async function NewsComments({ item }: { item: NewsItem }) {
  const [comments, mine, caller] = await Promise.all([getNewsComments(item.id), myActivity(item.id), currentCaller()])
  const waiting = mine?.comments.filter((comment) => comment.moderation.state !== 'approved') ?? []
  return (
    <section id="comments" className="feedback" aria-labelledby="comments-heading">
      <h2 id="comments-heading">Comments</h2>
      {comments.length > 0 ? (
        <ol className="feedback-list">
          {comments.map((comment) => (
            <li key={comment.id}>
              <p className="feedback-meta">
                <Author author={comment.author} />
                <span>{dayOf(comment.at)}</span>
              </p>
              <div className="feedback-text">
                <Paragraphs text={comment.text} />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="feedback-status">No comments yet.</p>
      )}
      {waiting.length > 0 ? (
        <div className="feedback-write">
          <h3>Your comments</h3>
          <ul className="feedback-list">
            {waiting.map((comment) => (
              <li key={comment.id}>
                <p className="feedback-status">
                  {comment.moderation.state === 'rejected'
                    ? `Not published: ${comment.moderation.reason}`
                    : 'Waiting for a club volunteer to check it.'}
                </p>
                <div className="feedback-text">
                  <Paragraphs text={comment.text} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <div className="feedback-write">
        <h3>Add a comment</h3>
        {caller.kind === 'member' ? (
          <CommentForm news={item.id} slug={item.slug} />
        ) : signInOpen() ? (
          <p className="feedback-prompt">
            <a href="/sign-in">Sign in</a> to comment.
          </p>
        ) : (
          <p className="feedback-prompt">Club members can comment once signed in.</p>
        )}
      </div>
    </section>
  )
}
