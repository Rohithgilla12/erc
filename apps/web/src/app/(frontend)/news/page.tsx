import { ANALYTICS_EVENTS, NEWS_CATEGORIES, newsCategoryLabel, parseListPage, parseNewsCategory, withPageParam, type NewsCategory } from '@erc/domain'
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import React from 'react'

import { findNews } from '@/content/news'

import { Pagination } from '../learn/_components/lists'
import { collectionPage, JsonLd } from '../structured-data'

import { NEWS_FEED_PATH } from './_components/feed'
import { NewsList } from './_components/news-list'

import '../learn/_components/learn.css'

type Props = { searchParams: Promise<{ page?: string | string[]; category?: string | string[] }> }

const description = 'Running, cycling, and gear news for club runners in India, with official notices from AFI and SAI, picked and summarised by ERC, with a link to each original story.'

const listPath = (category: NewsCategory | null) => (category ? `/news?category=${category}` : '/news')

const titleOf = (category: NewsCategory | null, page: number) => {
  const name = category ? (category === 'official' ? 'Official notices' : `${newsCategoryLabel(category)} news`) : 'News'
  return page === 1 ? name : `${name}, page ${page}`
}

const paramsOf = async (searchParams: Props['searchParams']) => {
  const params = await searchParams
  return { page: parseListPage(params.page), category: parseNewsCategory(params.category) }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page, category } = await paramsOf(searchParams)
  return {
    title: titleOf(category, page),
    description,
    alternates: { canonical: withPageParam(listPath(category), page), types: { 'application/rss+xml': NEWS_FEED_PATH } },
  }
}

export default async function NewsPage({ searchParams }: Props) {
  const { page, category } = await paramsOf(searchParams)
  const news = await findNews(page, category)
  const path = listPath(category)
  // Temporary, because the page can exist again once more news is published.
  if (news.page !== page) redirect(withPageParam(path, news.page))
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'News', path: '/news' },
  ]

  return (
    <div className="page news">
      <JsonLd data={collectionPage({ name: titleOf(category, 1), description, path: withPageParam(path, page), crumbs })} />
      <header className="news-head">
        <h1>{titleOf(category, page)}</h1>
        <p className="lede">{description}</p>
        <p>
          <a href={NEWS_FEED_PATH}>Follow the news by RSS</a>
        </p>
      </header>
      <nav aria-label="News categories">
        <ul className="news-filters">
          {[null, ...NEWS_CATEGORIES.map(({ key }) => key)].map((key) => (
            <li key={key ?? 'all'}>
              <a
                className="pill"
                href={listPath(key)}
                aria-current={category === key ? 'page' : undefined}
                data-umami-event={ANALYTICS_EVENTS.filter}
                data-umami-event-list="news"
                data-umami-event-category={key ?? 'all'}
              >
                {key ? newsCategoryLabel(key) : 'All'}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {news.items.length === 0 ? (
        <p className="empty-note">{category ? 'No news in this category yet.' : 'No news yet.'}</p>
      ) : (
        <NewsList items={news.items} headingLevel="h2" />
      )}
      <Pagination list={news} href={path} />
    </div>
  )
}
