import { parseListPage, readingsHref, withPageParam } from '@erc/domain'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import React from 'react'

import { findPosts, getTopic } from '@/content/learn'
import { findReadings, READINGS_PREVIEW } from '@/content/readings'

import { Breadcrumbs, Pagination, PostList } from '../../_components/lists'
import { ReadingList } from '../../_components/readings'
import { collectionPage, JsonLd } from '../../../structured-data'

import '../../_components/learn.css'

type Props = { params: Promise<{ topic: string }>; searchParams: Promise<{ page?: string | string[] }> }

const topicOf = async (params: Props['params']) => {
  const topic = await getTopic((await params).topic)
  if (!topic) notFound()
  return topic
}

const pathOf = (slug: string) => `/learn/topic/${slug}`

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const topic = await topicOf(params)
  const page = parseListPage((await searchParams).page)
  return {
    title: page === 1 ? topic.title : `${topic.title}, page ${page}`,
    description: topic.description,
    alternates: { canonical: withPageParam(pathOf(topic.slug), page) },
  }
}

export default async function TopicPage({ params, searchParams }: Props) {
  const topic = await topicOf(params)
  const page = parseListPage((await searchParams).page)
  const readingFilter = { topic: topic.slug, kind: null }
  const [posts, readings] = await Promise.all([findPosts({ kind: 'topic', id: topic.id }, page), findReadings(readingFilter, 1)])
  if (posts.page !== page) redirect(withPageParam(pathOf(topic.slug), posts.page))
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Learn', path: '/learn' },
    { name: topic.title, path: pathOf(topic.slug) },
  ]

  return (
    <div className="page learn">
      <JsonLd data={collectionPage({ name: topic.title, description: topic.description, path: withPageParam(pathOf(topic.slug), page), crumbs })} />
      <header className="learn-head">
        <Breadcrumbs crumbs={crumbs} />
        <h1>{topic.title}</h1>
        <p className="lede">{topic.description}</p>
      </header>
      <section aria-label="Articles">
        {posts.items.length === 0 ? (
          <p className="empty-note">
            No articles in this topic yet. <a href="/learn">See every topic</a>.
          </p>
        ) : (
          <PostList posts={posts.items} />
        )}
        <Pagination list={posts} href={pathOf(topic.slug)} />
      </section>
      {page === 1 && readings.items.length > 0 ? (
        <section aria-labelledby="reading-heading">
          <h2 id="reading-heading" className="section-label">
            Reading from around the web
          </h2>
          <ReadingList readings={readings.items.slice(0, READINGS_PREVIEW)} />
          {readings.total > READINGS_PREVIEW ? (
            <a className="reading-more" href={readingsHref(readingFilter)}>
              {`See all ${readings.total} on ${topic.title}`}
            </a>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}
