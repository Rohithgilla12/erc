import { ANALYTICS_EVENTS, gearBuyHref, gearCategoryLabel, gearPriceBandLabel } from '@erc/domain'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { gearPath, getGearItem } from '@/content/gear'

import { breadcrumbList, JsonLd } from '../../structured-data'

import '../gear.css'

type Props = { params: Promise<{ slug: string }> }

const itemOf = async (params: Props['params']) => {
  const item = await getGearItem((await params).slug)
  if (!item) notFound()
  return item
}

const titleOf = (item: { brand: string; name: string }) => `${item.brand} ${item.name}`

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await itemOf(params)
  return { title: titleOf(item), description: item.description, alternates: { canonical: gearPath(item) } }
}

export default async function GearItemPage({ params }: Props) {
  const item = await itemOf(params)
  const path = gearPath(item)

  return (
    <article className="page gear-detail">
      <JsonLd
        data={{
          '@graph': [
            breadcrumbList([
              { name: 'Home', path: '/' },
              { name: 'Gear', path: '/gear' },
              { name: titleOf(item), path },
            ]),
          ],
        }}
      />
      <header className="gear-detail-head">
        <a className="back-link" href="/gear">
          All gear
        </a>
        <p className="gear-brand">{item.brand}</p>
        <h1>{item.name}</h1>
        <p className="gear-meta">
          <a href={`/gear#${item.category}`}>{gearCategoryLabel(item.category)}</a>
          {item.priceBand ? <span>{gearPriceBandLabel(item.priceBand)}</span> : null}
        </p>
      </header>

      {item.image ? <img src={item.image.url} alt={item.image.alt} className="gear-image" /> : null}
      <p className="gear-about">{item.description}</p>

      <section className="gear-section" aria-labelledby="gear-why">
        <h2 id="gear-why">Why it helps</h2>
        <p>{item.whyItHelps}</p>
      </section>

      {item.caution ? (
        <aside className="gear-caution" aria-labelledby="gear-caution">
          <h2 id="gear-caution">Before you use it</h2>
          <p>{item.caution}</p>
        </aside>
      ) : null}

      {item.buyLinks.length > 0 ? (
        <section className="gear-section" aria-labelledby="gear-buy">
          <h2 id="gear-buy">Where to buy</h2>
          <ul className="gear-buy">
            {item.buyLinks.map((link, index) => (
              <li key={link.url}>
                <a
                  className={index === 0 ? 'button' : 'button button-secondary'}
                  href={gearBuyHref(link.url, item.slug)}
                  rel="noopener"
                  data-umami-event={ANALYTICS_EVENTS.outbound}
                  data-umami-event-kind="gear-buy"
                  data-umami-event-item={item.slug}
                  data-umami-event-retailer={link.retailer}
                >
                  Buy at {link.retailer}
                </a>
              </li>
            ))}
          </ul>
          <p className="gear-note">Prices, sizes, and stock change often, so check the retailer’s page before you buy.</p>
        </section>
      ) : null}

      {item.related.length > 0 ? (
        <section className="gear-section" aria-labelledby="gear-related">
          <h2 id="gear-related">Related reading</h2>
          <ul className="gear-related">
            {item.related.map((post) => (
              <li key={post.slug}>
                <a href={`/learn/${post.slug}`}>{post.title}</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}
