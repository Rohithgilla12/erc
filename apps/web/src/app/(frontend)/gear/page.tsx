import { ANALYTICS_EVENTS, gearPriceBandLabel, groupGearByCategory } from '@erc/domain'
import type { Metadata } from 'next'
import { connection } from 'next/server'

import { gearPath, listGear } from '@/content/gear'

import { breadcrumbList, JsonLd } from '../structured-data'

import './gear.css'

const DESCRIPTION =
  'Useful, underrated running kit sold in India, from hydration belts and vests to gels, electrolytes, sun protection, and shoe care, with what each is for.'

export const metadata: Metadata = { title: 'Gear', description: DESCRIPTION, alternates: { canonical: '/gear' } }

export default async function GearPage() {
  // Read per request, never at build time: the image is built without a database.
  await connection()
  const groups = groupGearByCategory(await listGear())

  return (
    <div className="page gear">
      <JsonLd data={{ '@graph': [breadcrumbList([{ name: 'Home', path: '/' }, { name: 'Gear', path: '/gear' }])] }} />
      <header className="gear-head">
        <h1>Gear</h1>
        <p className="lede">
          Useful, underrated kit for running in India: ways to carry water and fuel, clothes that dry fast, and small fixes for sun, sweat,
          and chafing.
        </p>
        <p>
          Every pick says why a runner would use it. Most categories include a budget option, and prices are rough bands, so check the
          retailer for today’s price. Gels, electrolytes, and supports come with a caution: read it, and check with your coach or doctor if
          it applies to you.
        </p>
      </header>

      {groups.length === 0 ? (
        <p className="empty">Gear picks are on their way.</p>
      ) : (
        <nav aria-label="Gear categories">
          <ul className="gear-index">
            {groups.map(({ category, label }) => (
              <li key={category}>
                <a
                  className="pill"
                  href={`#${category}`}
                  data-umami-event={ANALYTICS_EVENTS.filter}
                  data-umami-event-section="gear"
                  data-umami-event-category={category}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {groups.map(({ category, label, items }) => (
        <section key={category} id={category} className="gear-group" aria-labelledby={`${category}-heading`}>
          <h2 id={`${category}-heading`}>{label}</h2>
          <ul className="gear-list">
            {items.map((item) => (
              <li key={item.slug} className="gear-card">
                {item.image ? <img src={item.image.url} alt="" className="gear-thumb" loading="lazy" /> : null}
                <p className="gear-brand">{item.brand}</p>
                <h3>
                  <a href={gearPath(item)}>{item.name}</a>
                </h3>
                <p className="gear-description">{item.description}</p>
                {item.priceBand || item.caution ? (
                  <p className="gear-meta">
                    {item.priceBand ? <span>{gearPriceBandLabel(item.priceBand)}</span> : null}
                    {item.caution ? <span className="gear-flag">Caution inside</span> : null}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
