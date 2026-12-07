'use client'

import React, { useState, type ReactNode } from 'react'

import { NEWS_STRIP_COOKIE, NEWS_STRIP_COOKIE_MAX_AGE_S } from './news-strip-cookie'

/**
 * Closing hides the strip at once and sets a cookie, so the server leaves it out of later pages until there is news
 * the visitor has not closed. A shift that follows the visitor's own tap does not count as layout shift.
 */
export function NewsStripFrame({ ids, children }: { ids: readonly number[]; children: ReactNode }) {
  const [closed, setClosed] = useState(false)
  if (closed) return null
  const close = () => {
    const secure = window.location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `${NEWS_STRIP_COOKIE}=${ids.join('.')}; Path=/; Max-Age=${NEWS_STRIP_COOKIE_MAX_AGE_S}; SameSite=Lax${secure}`
    setClosed(true)
  }
  return (
    <aside className="news-strip" aria-labelledby="news-strip-heading">
      {children}
      <button type="button" className="news-strip-close" onClick={close} aria-label="Close the news strip">
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  )
}
