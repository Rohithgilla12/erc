import {
  ANALYTICS_EVENTS,
  brandKeyOf,
  isNewRelease,
  labReviewLabel,
  NO_SHOE_FILTERS,
  publisherOf,
  SHOE_CATEGORIES,
  shoeMarketRows,
  shoesHref,
  shoeSpecRows,
  todayIn,
  withUtm,
  type ShoeSpecRow,
} from '@erc/domain'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Fragment } from 'react'

import { getShoe, type PublicShoe } from '@/content/reviews'

import { RatingLine, ReviewsSection } from '../../_feedback/feedback'
import { breadcrumbList, JsonLd } from '../../structured-data'
import { ShoeBadges } from '../_components/shoe-badges'

import '../shoes.css'

type Props = { params: Promise<{ slug: string }> }

const shoeOf = async (params: Props['params']) => {
  const shoe = await getShoe((await params).slug)
  if (!shoe) notFound()
  return shoe
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shoe = await shoeOf(params)
  return { title: `${shoe.brand} ${shoe.model}`, description: shoe.description, alternates: { canonical: `/shoes/${shoe.slug}` } }
}

export default async function ShoePage({ params }: Props) {
  const shoe = await shoeOf(params)
  const path = `/shoes/${shoe.slug}`
  const category = SHOE_CATEGORIES.find(({ key }) => key === shoe.category)
  // A shoe whose model name is its only version would repeat its heading.
  const specRows = shoeSpecRows({ ...shoe.specs, currentVersion: shoe.specs.currentVersion === shoe.model ? null : shoe.specs.currentVersion })
  const marketRows = shoeMarketRows(shoe.market)
  const isNew = isNewRelease(shoe.market.releasedOn, todayIn('Asia/Kolkata'))
  const notSold = shoe.market.availableInIndia === 'not-sold'

  return (
    <article className="page shoe-detail">
      <JsonLd
        data={{
          '@graph': [
            breadcrumbList([
              { name: 'Home', path: '/' },
              { name: 'Shoes', path: '/shoes' },
              { name: `${shoe.brand} ${shoe.model}`, path },
            ]),
          ],
        }}
      />
      <header className="shoe-detail-head">
        <a className="back-link" href="/shoes">
          All shoes
        </a>
        <p className="shoe-brand">
          <a href={shoesHref({ ...NO_SHOE_FILTERS, brand: brandKeyOf(shoe.brand) })}>{shoe.brand}</a>
        </p>
        <h1>{shoe.model}</h1>
        {isNew || notSold ? (
          <p className="shoe-market">
            <ShoeBadges isNew={isNew} notSold={notSold} />
          </p>
        ) : null}
        {shoe.rating.count > 0 ? <RatingLine rating={shoe.rating} /> : null}
      </header>
      {shoe.image ? <img src={shoe.image.url} alt={shoe.image.alt} className="shoe-image" /> : null}
      <p className="shoe-about">{shoe.description}</p>
      {shoe.bestFor ? (
        <section className="shoe-best-for" aria-labelledby="shoe-best-for">
          <h2 id="shoe-best-for">Best for</h2>
          <p>{shoe.bestFor}</p>
        </section>
      ) : null}
      {marketRows.length > 0 || shoe.buyLinks.length > 0 ? <BuySection shoe={shoe} rows={marketRows} /> : null}
      <section className="shoe-specs" aria-labelledby="shoe-specs">
        <h2 id="shoe-specs">Specs</h2>
        <dl className="shoe-facts">
          <dt>Category</dt>
          <dd>
            <a href={shoesHref({ ...NO_SHOE_FILTERS, category: shoe.category })}>{category?.label ?? shoe.category}</a>
          </dd>
          <Rows rows={specRows} />
        </dl>
        {shoe.labReviewUrl ? (
          <p className="shoe-lab-review">
            <a
              href={withUtm(shoe.labReviewUrl, { medium: 'lab-review', campaign: 'shoes', content: shoe.slug })}
              rel="noopener"
              data-umami-event={ANALYTICS_EVENTS.outbound}
              data-umami-event-kind="lab-review"
              data-umami-event-slug={shoe.slug}
              data-umami-event-publisher={publisherOf(shoe.labReviewUrl) ?? undefined}
            >
              {labReviewLabel(shoe.labReviewUrl)}
            </a>
          </p>
        ) : null}
      </section>
      <ReviewsSection subject={{ kind: 'shoes', id: shoe.id }} path={path} noun="shoe" />
    </article>
  )
}

function Rows({ rows }: { rows: ShoeSpecRow[] }) {
  return rows.map((row) => (
    <Fragment key={row.label}>
      <dt>{row.label}</dt>
      <dd>{row.value}</dd>
    </Fragment>
  ))
}

function BuySection({ shoe, rows }: { shoe: PublicShoe; rows: ShoeSpecRow[] }) {
  const sponsored = shoe.buyLinks.some((link) => link.affiliate)
  const buyable = shoe.buyLinks.length > 0 || shoe.market.mrpInr !== null
  return (
    <section className="shoe-buy" aria-labelledby="shoe-buy">
      <h2 id="shoe-buy">{buyable ? 'Price and where to buy' : 'Availability'}</h2>
      {rows.length > 0 ? (
        <dl className="shoe-facts">
          <Rows rows={rows} />
        </dl>
      ) : null}
      {shoe.buyLinks.length > 0 ? (
        <>
          <ul className="shoe-buy-links">
            {shoe.buyLinks.map((link, index) => (
              <li key={link.url}>
                <a
                  className={index === 0 ? 'button' : 'button button-secondary'}
                  href={withUtm(link.url, { medium: 'shoe-buy', campaign: 'shoes', content: shoe.slug })}
                  rel={link.affiliate ? 'noopener sponsored' : 'noopener'}
                  data-umami-event={ANALYTICS_EVENTS.outbound}
                  data-umami-event-kind="shoe-buy"
                  data-umami-event-slug={shoe.slug}
                  data-umami-event-retailer={link.retailer}
                >
                  Buy at {link.retailer}
                </a>
              </li>
            ))}
          </ul>
          <p className="shoe-buy-note">
            Buy links go to the brand or an official seller, where the price may be below the MRP.
            {sponsored ? ' ERC may earn a commission from some of these links.' : ''}
          </p>
        </>
      ) : null}
    </section>
  )
}
