import {
  ANALYTICS_EVENTS,
  brandKeyOf,
  INDIA_AVAILABILITY,
  isNewRelease,
  matchesShoeFilters,
  mrpLabel,
  NO_SHOE_FILTERS,
  parseShoeFilters,
  SHOE_CATEGORIES,
  SHOE_PRICE_BANDS,
  SHOE_SUPPORT,
  shoeBrandsOf,
  shoeFilterLabels,
  shoesHref,
  shoeSummary,
  todayIn,
  type ShoeCategory,
  type ShoeFilters,
} from '@erc/domain'
import type { Metadata } from 'next'
import { connection } from 'next/server'
import type { ReactNode } from 'react'

import { getShoes, type PublicShoe } from '@/content/reviews'

import { RatingLine } from '../_feedback/feedback'
import { breadcrumbList, JsonLd } from '../structured-data'
import { ShoeBadges } from './_components/shoe-badges'

import './shoes.css'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const DESCRIPTION = 'Running shoes reviewed by Endurance Run Club members: what each is for, its specs, its Indian MRP, and what runners who ran in them found.'

const labelOf = (category: ShoeCategory) => SHOE_CATEGORIES.find(({ key }) => key === category)?.label ?? category

const listOf = async (searchParams: Props['searchParams']) => {
  // Read per request, never at build time: the image is built without a database.
  await connection()
  const shoes = await getShoes()
  const brands = shoeBrandsOf(shoes.map((shoe) => shoe.brand))
  const filters = parseShoeFilters(await searchParams, brands.map(({ key }) => key))
  return { shoes, brands, filters }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { brands, filters } = await listOf(searchParams)
  const named = [
    filters.brand ? brands.find(({ key }) => key === filters.brand)?.label : null,
    filters.support ? SHOE_SUPPORT.find(({ key }) => key === filters.support)?.label.toLowerCase() : null,
    filters.category ? labelOf(filters.category).toLowerCase() : null,
  ]
    .filter(Boolean)
    .join(' ')
  return {
    title: named ? `${named.charAt(0).toUpperCase()}${named.slice(1)} shoes` : 'Shoes',
    description: DESCRIPTION,
    // A filtered list is the same shoes as the full one, so it points search engines there.
    alternates: { canonical: '/shoes' },
  }
}

export default async function ShoesPage({ searchParams }: Props) {
  const { shoes, brands, filters } = await listOf(searchParams)
  const today = todayIn('Asia/Kolkata')
  const matching = (wanted: ShoeFilters) => shoes.filter((shoe) => matchesShoeFilters({ ...shoe, support: shoe.specs.support, ...shoe.market }, wanted, today))
  const shown = matching(filters)
  const active = shoeFilterLabels(filters, brands)
  // A choice that would empty the list is shown but not linked, so no filter leads to a dead end.
  const link = (change: Partial<ShoeFilters>) => ({ href: shoesHref({ ...filters, ...change }), empty: matching({ ...filters, ...change }).length === 0 })

  return (
    <div className="page shoes">
      <JsonLd data={{ '@graph': [breadcrumbList([{ name: 'Home', path: '/' }, { name: 'Shoes', path: '/shoes' }])] }} />
      <header className="shoes-head">
        <h1>Shoes</h1>
        <p className="lede">Shoes club runners use, with specs, Indian MRPs, and reviews from members who have run in them. Ratings count approved reviews only.</p>
        <p>
          New to choosing shoes? Read the <a href="/learn/topic/shoes-and-kit">shoe guides</a> on rotation, replacing worn pairs, stability and drop, and trail shoes.
        </p>
      </header>

      <nav className="shoe-filter-groups" aria-label="Shoe filters">
        <FilterGroup id="filter-category" label="Category">
          <FilterLink {...link({ category: null })} selected={filters.category === null} group="category" value="all">
            All
          </FilterLink>
          {SHOE_CATEGORIES.map(({ key, label }) => (
            <FilterLink key={key} {...link({ category: key })} selected={filters.category === key} group="category" value={key}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>

        <FilterGroup id="filter-support" label="Support">
          <FilterLink {...link({ support: null })} selected={filters.support === null} group="support" value="any">
            Any
          </FilterLink>
          {SHOE_SUPPORT.map(({ key, label }) => (
            <FilterLink key={key} {...link({ support: key })} selected={filters.support === key} group="support" value={key}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>

        <FilterGroup id="filter-price" label="Indian MRP">
          <FilterLink {...link({ price: null })} selected={filters.price === null} group="price" value="any">
            Any
          </FilterLink>
          {SHOE_PRICE_BANDS.map(({ key, label }) => (
            <FilterLink key={key} {...link({ price: key })} selected={filters.price === key} group="price" value={key}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>

        <FilterGroup id="filter-brand" label="Brand">
          <FilterLink {...link({ brand: null })} selected={filters.brand === null} group="brand" value="all">
            All
          </FilterLink>
          {brands.map(({ key, label }) => (
            <FilterLink key={key} {...link({ brand: key })} selected={filters.brand === key} group="brand" value={key}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>

        <FilterGroup id="filter-show" label="Show only">
          <FilterLink {...link({ newReleases: !filters.newReleases })} selected={filters.newReleases} toggle group="release" value="new">
            New releases
          </FilterLink>
          {INDIA_AVAILABILITY.map(({ key, label }) => (
            <FilterLink key={key} {...link({ india: filters.india === key ? null : key })} selected={filters.india === key} toggle group="india" value={key}>
              {label}
            </FilterLink>
          ))}
        </FilterGroup>
      </nav>

      <p className="shoe-count">
        <strong>{shown.length === 1 ? '1 shoe' : `${shown.length} shoes`}</strong>
        {active.length > 0 ? (
          <>
            <span>{active.join(' · ')}</span>
            <a href="/shoes">Clear filters</a>
          </>
        ) : null}
      </p>

      {shown.length === 0 ? <p className="empty">{shoes.length === 0 ? 'Shoes are on their way.' : 'No shoes match these filters yet.'}</p> : null}

      <ul className="shoe-list">
        {shown.map((shoe) => (
          <ShoeCard key={shoe.slug} shoe={shoe} isNew={isNewRelease(shoe.market.releasedOn, today)} />
        ))}
      </ul>
    </div>
  )
}

function FilterGroup({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="shoe-filter-group">
      <p className="shoe-filter-label" id={id}>
        {label}
      </p>
      <ul className="shoe-filters" aria-labelledby={id}>
        {children}
      </ul>
    </div>
  )
}

/** A toggle's link takes its filter off again, so only a one-of-many choice is the page it links to. */
function FilterLink(props: { href: string; empty: boolean; selected: boolean; toggle?: boolean; group: string; value: string; children: ReactNode }) {
  const { href, empty, selected, toggle = false, group, value, children } = props
  if (empty && !selected) {
    return (
      <li>
        <span className="pill" aria-disabled="true">
          {children}
        </span>
      </li>
    )
  }
  return (
    <li>
      <a
        className="pill"
        href={href}
        aria-current={selected ? (toggle ? 'true' : 'page') : undefined}
        rel={href.includes('?') ? 'nofollow' : undefined}
        data-umami-event={ANALYTICS_EVENTS.filter}
        data-umami-event-group={group}
        data-umami-event-value={value}
      >
        {children}
      </a>
    </li>
  )
}

function ShoeCard({ shoe, isNew }: { shoe: PublicShoe; isNew: boolean }) {
  const summary = shoeSummary(shoe.specs)
  const notSold = shoe.market.availableInIndia === 'not-sold'
  const hasMarket = shoe.market.mrpInr !== null || isNew || notSold
  return (
    <li className="shoe-item">
      {shoe.image ? <img src={shoe.image.url} alt="" className="shoe-thumb" loading="lazy" /> : null}
      <div className="shoe-item-text">
        <p className="shoe-brand">
          <a href={shoesHref({ ...NO_SHOE_FILTERS, brand: brandKeyOf(shoe.brand) })}>{shoe.brand}</a> <span aria-hidden="true">·</span> {labelOf(shoe.category)}
        </p>
        <h2>
          <a href={`/shoes/${shoe.slug}`}>{shoe.model}</a>
        </h2>
        <RatingLine rating={shoe.rating} />
        <p className="shoe-description">{shoe.description}</p>
        {summary.length > 0 ? <p className="shoe-summary">{summary.join(', ')}</p> : null}
        {hasMarket ? (
          <p className="shoe-market">
            {shoe.market.mrpInr === null ? null : <span className="shoe-price">{mrpLabel(shoe.market.mrpInr)}</span>}
            <ShoeBadges isNew={isNew} notSold={notSold} />
          </p>
        ) : null}
      </div>
    </li>
  )
}
