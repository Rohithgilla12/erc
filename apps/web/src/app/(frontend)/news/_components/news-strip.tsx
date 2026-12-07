import { CLUB_TIME_ZONE, newsCategoryLabel, todayIn } from '@erc/domain'
import { cookies } from 'next/headers'
import React from 'react'

import { findFreshNews, newsPath } from '@/content/news'

import { closedIdsOf, NEWS_STRIP_COOKIE } from './news-strip-cookie'
import { NewsStripFrame } from './news-strip-frame'

import './news.css'

const STRIP_ITEMS = 3

/**
 * The home page's strip of news dated today or yesterday in IST, above the page and in its flow, so it covers nothing
 * and is in the first paint. Left out when there is no such news, or when the visitor closed it on these same items.
 */
export async function NewsStrip() {
  const today = todayIn(CLUB_TIME_ZONE)
  const items = (await findFreshNews(today)).slice(0, STRIP_ITEMS)
  if (items.length === 0) return null
  const closed = closedIdsOf((await cookies()).get(NEWS_STRIP_COOKIE)?.value)
  if (items.every((item) => closed.has(item.id))) return null
  return (
    <div className="news-strip-wrap">
      <NewsStripFrame ids={items.map((item) => item.id)}>
        <p className="news-strip-heading" id="news-strip-heading">
          New in the last day
        </p>
        <ul className="news-strip-list">
          {items.map((item) => (
            <li key={item.id}>
              <a href={newsPath(item)}>{item.headline}</a>
              <span className="news-strip-meta">
                {item.publishedOn === today ? 'Today' : 'Yesterday'}
                {item.category ? ` · ${newsCategoryLabel(item.category)}` : null}
              </span>
            </li>
          ))}
        </ul>
        <a className="news-strip-more" href="/news">
          See all news
        </a>
      </NewsStripFrame>
    </div>
  )
}
