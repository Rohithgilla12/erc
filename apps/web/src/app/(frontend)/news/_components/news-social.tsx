'use client'

import { ANALYTICS_EVENTS, NEWS_COMMENT_MAX } from '@erc/domain'
import React, { useActionState, useState } from 'react'

import { commentOnNewsAction, likeNewsAction, type FeedbackFormState, type NewsLikeState } from '@/members/actions'

const countLabel = (count: number) => `${count.toLocaleString('en-GB')} ${count === 1 ? 'like' : 'likes'}`

/**
 * Sends the state the member wants, so a double tap cannot undo itself. While the request is in flight the button
 * already shows the new state; without JavaScript the form posts and the page comes back with it.
 */
export function LikeButton({ news, slug, initial }: { news: number; slug: string; initial: NewsLikeState }) {
  const [state, action, pending] = useActionState(likeNewsAction, initial)
  const liked = pending ? !state.liked : state.liked
  const count = pending ? state.count + (state.liked ? -1 : 1) : state.count
  return (
    <form action={action} className="news-like">
      <input type="hidden" name="news" value={news} />
      <input type="hidden" name="liked" value={String(!state.liked)} />
      <button
        type="submit"
        className="pill news-like-button"
        aria-pressed={liked}
        disabled={pending}
        data-umami-event={ANALYTICS_EVENTS.like}
        data-umami-event-news={slug}
        data-umami-event-state={state.liked ? 'unlike' : 'like'}
      >
        <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {liked ? 'Liked' : 'Like'}
      </button>
      <span className="news-like-count" aria-live="polite">
        {countLabel(count)}
      </span>
      {state.notice ? (
        <span className="member-alert" role="alert">
          {state.notice}
        </span>
      ) : null}
    </form>
  )
}

/** For a visitor who is not signed in: the count, and the way to sign in to add theirs. */
export function LikeCount({ count, signIn }: { count: number; signIn: boolean }) {
  return (
    <div className="news-like">
      {signIn ? (
        <a className="pill news-like-button" href="/sign-in">
          <span aria-hidden="true">♡</span> Sign in to like
        </a>
      ) : null}
      <span className="news-like-count">{countLabel(count)}</span>
    </div>
  )
}

/**
 * The phone's own share sheet where the browser has one; elsewhere the menu opens with a copy button and links to
 * WhatsApp and X. A `<details>` element, so the menu works before scripts load and the page never shifts when they do.
 */
export function ShareNews({ url, title, slug }: { url: string; title: string; slug: string }) {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle')
  const shareText = `${title} ${url}`
  const share = (event: React.MouseEvent<HTMLElement>) => {
    if (typeof navigator.share !== 'function') return
    event.preventDefault()
    const menu = event.currentTarget.parentElement
    // Closing the sheet is an AbortError; any other failure means the browser could not share, so the menu opens.
    navigator.share({ title, url }).catch((error: unknown) => {
      if (menu instanceof HTMLDetailsElement && !(error instanceof DOMException && error.name === 'AbortError')) menu.open = true
    })
  }
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }
  const tracked = (method: string) => ({ 'data-umami-event': ANALYTICS_EVENTS.share, 'data-umami-event-method': method, 'data-umami-event-news': slug })
  return (
    <details className="news-share">
      <summary className="pill" onClick={share} {...tracked('share-button')}>
        Share
      </summary>
      <div className="news-share-options">
        <button type="button" className="pill" onClick={copyLink} {...tracked('copy')}>
          {copy === 'copied' ? 'Link copied' : 'Copy link'}
        </button>
        <a className="pill" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" {...tracked('whatsapp')}>
          WhatsApp
        </a>
        <a
          className="pill"
          href={`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          {...tracked('x')}
        >
          X
        </a>
        {copy === 'failed' ? (
          <label className="member-field news-share-url">
            <span>Copy this link</span>
            <input readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
          </label>
        ) : null}
      </div>
    </details>
  )
}

export function CommentForm({ news, slug }: { news: number; slug: string }) {
  const [state, action, pending] = useActionState(commentOnNewsAction, { values: {} } satisfies FeedbackFormState)
  const error = state.errors?.text
  return (
    <form className="member-form feedback-form" action={action}>
      {state.saved ? (
        <p className="member-saved" role="status">
          {state.saved}
        </p>
      ) : null}
      {state.notice ? (
        <p className="member-alert" role="alert">
          {state.notice}
        </p>
      ) : null}
      <input type="hidden" name="news" value={news} />
      <label className="member-field">
        <span>Your comment</span>
        <textarea
          name="text"
          required
          rows={4}
          maxLength={NEWS_COMMENT_MAX}
          defaultValue={state.values.text ?? ''}
          {...(error ? { 'aria-invalid': true, 'aria-describedby': 'news-comment-error' } : {})}
        />
        {error ? (
          <span className="member-error" id="news-comment-error">
            {error}
          </span>
        ) : null}
        <span className="member-hint">Plain text, up to {NEWS_COMMENT_MAX.toLocaleString('en-GB')} characters. Comments show once a club volunteer has checked them.</span>
      </label>
      <div className="member-row">
        <button className="button" type="submit" disabled={pending} data-umami-event={ANALYTICS_EVENTS.comment} data-umami-event-news={slug}>
          Send comment
        </button>
      </div>
    </form>
  )
}
