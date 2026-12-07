import { parseShoeCategory, parseShoeSupport, SHOE_CATEGORIES, SHOE_SUPPORT, shoeSummary, type ShoeCategory, type ShoeSupport } from '@erc/domain'
import type { Metadata } from 'next'
import { connection } from 'next/server'

import { getShoes } from '@/content/reviews'

import { RatingLine } from '../_feedback/feedback'
import { breadcrumbList, JsonLd } from '../structured-data'

import './shoes.css'

type Props = { searchParams: Promise<{ category?: string | string[]; support?: string | string[] }> }

const DESCRIPTION = 'Running shoes reviewed by Endurance Run Club members: what each is for, its specs, and what runners who ran in them found.'

const labelOf = (category: ShoeCategory) => SHOE_CATEGORIES.find(({ key }) => key === category)?.label ?? category
const supportLabelOf = (support: ShoeSupport) => SHOE_SUPPORT.find(({ key }) => key === support)?.label ?? support

const filtersOf = async (searchParams: Props['searchParams']) => {
  const params = await searchParams
  return { category: parseShoeCategory(params.category), support: parseShoeSupport(params.support) }
}

const hrefOf = (category: ShoeCategory | null, support: ShoeSupport | null) => {
  const query = new URLSearchParams([...(category ? [['category', category]] : []), ...(support ? [['support', support]] : [])])
  return query.size > 0 ? `/shoes?${query}` : '/shoes'
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { category, support } = await filtersOf(searchParams)
  const named = [support ? supportLabelOf(support) : null, category ? labelOf(category).toLowerCase() : null].filter(Boolean).join(' ')
  return {
    title: named ? `${named.charAt(0).toUpperCase()}${named.slice(1)} shoes` : 'Shoes',
    description: DESCRIPTION,
    // A filtered list is the same shoes as the full one, so it points search engines there.
    alternates: { canonical: '/shoes' },
  }
}

export default async function ShoesPage({ searchParams }: Props) {
  // Read per request, never at build time: the image is built without a database.
  await connection()
  const { category, support } = await filtersOf(searchParams)
  const shoes = await getShoes(category, support)

  return (
    <div className="page shoes">
      <JsonLd data={{ '@graph': [breadcrumbList([{ name: 'Home', path: '/' }, { name: 'Shoes', path: '/shoes' }])] }} />
      <header className="shoes-head">
        <h1>Shoes</h1>
        <p className="lede">Shoes club runners use, with specs and reviews from members who have run in them. Ratings count approved reviews only.</p>
        <p>
          New to choosing shoes? Read the <a href="/learn/topic/shoes-and-kit">shoe guides</a> on rotation, replacing worn pairs, stability and drop, and trail shoes.
        </p>
      </header>

      <div className="shoe-filter-groups">
        <nav aria-label="Shoe categories">
          <ul className="shoe-filters">
            <li>
              <a className="pill" href={hrefOf(null, support)} aria-current={category === null ? 'page' : undefined}>
                All
              </a>
            </li>
            {SHOE_CATEGORIES.map(({ key, label }) => (
              <li key={key}>
                <a className="pill" href={hrefOf(key, support)} aria-current={category === key ? 'page' : undefined}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Support type">
          <ul className="shoe-filters">
            <li>
              <a className="pill" href={hrefOf(category, null)} aria-current={support === null ? 'page' : undefined}>
                Any support
              </a>
            </li>
            {SHOE_SUPPORT.map(({ key, label }) => (
              <li key={key}>
                <a className="pill" href={hrefOf(category, key)} aria-current={support === key ? 'page' : undefined}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {shoes.length === 0 ? <p className="empty">{category || support ? 'No shoes match these filters yet.' : 'Shoes are on their way.'}</p> : null}

      <ul className="shoe-list">
        {shoes.map((shoe) => {
          const summary = shoeSummary(shoe.specs)
          return (
            <li key={shoe.slug} className="shoe-item">
              {shoe.image ? <img src={shoe.image.url} alt="" className="shoe-thumb" loading="lazy" /> : null}
              <div className="shoe-item-text">
                <p className="shoe-brand">
                  {shoe.brand} <span aria-hidden="true">·</span> {labelOf(shoe.category)}
                </p>
                <h2>
                  <a href={`/shoes/${shoe.slug}`}>{shoe.model}</a>
                </h2>
                <RatingLine rating={shoe.rating} />
                <p className="shoe-description">{shoe.description}</p>
                {summary.length > 0 ? <p className="shoe-summary">{summary.join(', ')}</p> : null}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
