import { describe, expect, it } from 'vitest'

import {
  brandKeyOf,
  formatInr,
  formatLongDate,
  formatMonthYear,
  hasShoeFilters,
  isNewRelease,
  labReviewLabel,
  matchesShoeFilters,
  monthsBefore,
  mrpLabel,
  NO_SHOE_FILTERS,
  parseIndiaAvailability,
  parseShoeFilters,
  parseShoePriceBand,
  priceBandOf,
  publisherOf,
  shoeBrandsOf,
  shoeFilterLabels,
  shoeMarketRows,
  shoesHref,
  type LocalDate,
  type ShoeListing,
} from './index'

const today = '2026-12-07' as LocalDate
const date = (value: string) => value as LocalDate

describe('price bands', () => {
  it('puts each MRP in one band, a floor belonging to the band it starts', () => {
    expect([0, 7999, 8000, 11999, 12000, 15999, 16000, 34995].map(priceBandOf)).toEqual([
      'under-8000',
      'under-8000',
      '8000-12000',
      '8000-12000',
      '12000-16000',
      '12000-16000',
      '16000-plus',
      '16000-plus',
    ])
  })

  it('has no band for an unknown price', () => {
    expect([priceBandOf(null), priceBandOf(-1)]).toEqual([null, null])
  })

  it('reads a known band key and nothing else', () => {
    expect([parseShoePriceBand('under-8000'), parseShoePriceBand(['16000-plus']), parseShoePriceBand('cheap'), parseShoePriceBand(undefined)]).toEqual([
      'under-8000',
      '16000-plus',
      null,
      null,
    ])
  })
})

describe('rupees and dates', () => {
  it('groups rupees the Indian way', () => {
    expect([formatInr(999), formatInr(8000), formatInr(14999), formatInr(124999), formatInr(10000000)]).toEqual(['₹999', '₹8,000', '₹14,999', '₹1,24,999', '₹1,00,00,000'])
    expect(mrpLabel(22995)).toBe('MRP ₹22,995')
  })

  it('writes dates in words, to the day or the month', () => {
    expect(formatLongDate(date('2026-12-07'))).toBe('7 December 2026')
    expect(formatMonthYear(date('2026-09-22'))).toBe('September 2026')
  })
})

describe('new releases', () => {
  it('goes back whole months, falling back to the last day of a shorter month', () => {
    expect(monthsBefore(date('2026-12-07'), 6)).toBe('2026-06-07')
    expect(monthsBefore(date('2026-03-15'), 6)).toBe('2025-09-15')
    expect(monthsBefore(date('2026-08-31'), 6)).toBe('2026-02-28')
    expect(monthsBefore(date('2028-08-31'), 6)).toBe('2028-02-29')
  })

  it('counts a shoe released in the last six months, today included', () => {
    expect(isNewRelease(date('2026-12-07'), today)).toBe(true)
    expect(isNewRelease(date('2026-06-07'), today)).toBe(true)
    expect(isNewRelease(date('2026-06-06'), today)).toBe(false)
  })

  it('does not count a shoe with no date or one still to come', () => {
    expect(isNewRelease(null, today)).toBe(false)
    expect(isNewRelease(date('2026-12-08'), today)).toBe(false)
  })
})

describe('India availability and price rows', () => {
  it('reads sold and not sold, and leaves anything else unknown', () => {
    expect([parseIndiaAvailability('sold'), parseIndiaAvailability('not-sold'), parseIndiaAvailability('unknown'), parseIndiaAvailability('')]).toEqual([
      'sold',
      'not-sold',
      null,
      null,
    ])
  })

  it('lists release, MRP with the day it was checked, and availability', () => {
    expect(shoeMarketRows({ mrpInr: 14999, priceCheckedOn: date('2026-12-07'), releasedOn: date('2026-07-01'), availableInIndia: 'sold' })).toEqual([
      { label: 'Released', value: 'July 2026' },
      { label: 'MRP', value: '₹14,999, checked on 7 December 2026' },
      { label: 'In India', value: 'Sold in India' },
    ])
  })

  it('leaves out what is unknown', () => {
    expect(shoeMarketRows({ mrpInr: null, priceCheckedOn: null, releasedOn: null, availableInIndia: null })).toEqual([])
    expect(shoeMarketRows({ mrpInr: 9999, priceCheckedOn: null, releasedOn: null, availableInIndia: 'not-sold' })).toEqual([
      { label: 'MRP', value: '₹9,999' },
      { label: 'In India', value: 'Not sold in India yet' },
    ])
  })
})

describe('lab reviews', () => {
  it('names known publishers and falls back to the host', () => {
    expect(publisherOf('https://runrepeat.com/asics-novablast-6')).toBe('RunRepeat')
    expect(publisherOf('https://www.rtings.com/running-shoes/reviews/kiprun/kipstorm-tempo')).toBe('RTINGS.com')
    expect(publisherOf('https://lab.example.org/shoe')).toBe('lab.example.org')
    expect(publisherOf('/shoes')).toBeNull()
  })

  it('labels the link with the publisher', () => {
    expect(labReviewLabel('https://runrepeat.com/nike-pegasus-42')).toBe('Read the lab review on RunRepeat')
  })
})

describe('brands', () => {
  it('turns a brand into a URL value', () => {
    expect(['ASICS', 'New Balance', 'On', ' Hoka '].map(brandKeyOf)).toEqual(['asics', 'new-balance', 'on', 'hoka'])
  })

  it('lists each brand once, alphabetically whatever its capitals', () => {
    expect(shoeBrandsOf(['Nike', 'ASICS', 'adidas', 'Adidas', 'New Balance', 'Nike'])).toEqual([
      { key: 'adidas', label: 'adidas' },
      { key: 'asics', label: 'ASICS' },
      { key: 'new-balance', label: 'New Balance' },
      { key: 'nike', label: 'Nike' },
    ])
  })
})

describe('shoe filters', () => {
  const brands = ['asics', 'hoka', 'new-balance']

  it('reads every filter from the query', () => {
    expect(parseShoeFilters({ category: 'racing', support: 'neutral', price: '16000-plus', brand: 'new-balance', release: 'new', india: 'not-sold' }, brands)).toEqual({
      category: 'racing',
      support: 'neutral',
      price: '16000-plus',
      brand: 'new-balance',
      newReleases: true,
      india: 'not-sold',
    })
  })

  it('ignores values it does not know, including brands that are not listed', () => {
    expect(parseShoeFilters({ category: 'sandals', price: 'free', brand: 'acme', release: 'old', india: 'maybe' }, brands)).toEqual(NO_SHOE_FILTERS)
    expect(parseShoeFilters({ brand: 'New Balance' }, brands).brand).toBeNull()
  })

  it('builds links with parameters in a fixed order, and the bare list with none', () => {
    expect(shoesHref(NO_SHOE_FILTERS)).toBe('/shoes')
    expect(shoesHref({ ...NO_SHOE_FILTERS, india: 'sold', brand: 'hoka', newReleases: true, category: 'trail' })).toBe('/shoes?category=trail&brand=hoka&release=new&india=sold')
    expect(hasShoeFilters(NO_SHOE_FILTERS)).toBe(false)
    expect(hasShoeFilters({ ...NO_SHOE_FILTERS, price: 'under-8000' })).toBe(true)
  })

  it('round-trips a link through the parser', () => {
    const filters = { category: 'road-daily', support: 'stability', price: '12000-16000', brand: 'asics', newReleases: true, india: 'sold' } as const
    const search = shoesHref(filters).split('?')[1] ?? ''
    const query = Object.fromEntries(search.split('&').map((pair) => pair.split('=').map(decodeURIComponent)))
    expect(parseShoeFilters(query, brands)).toEqual(filters)
  })

  const novablast: ShoeListing = { brand: 'ASICS', category: 'road-daily', support: 'neutral', mrpInr: 14999, releasedOn: date('2026-07-01'), availableInIndia: 'sold' }
  const speedgoat: ShoeListing = { brand: 'Hoka', category: 'trail', support: 'neutral', mrpInr: null, releasedOn: date('2025-06-01'), availableInIndia: 'not-sold' }
  const unknown: ShoeListing = { brand: 'New Balance', category: 'road-tempo', support: null, mrpInr: null, releasedOn: null, availableInIndia: null }
  const matching = (filters: Partial<typeof NO_SHOE_FILTERS>) =>
    [novablast, speedgoat, unknown].filter((shoe) => matchesShoeFilters(shoe, { ...NO_SHOE_FILTERS, ...filters }, today)).map((shoe) => shoe.brand)

  it('matches every shoe with no filters', () => {
    expect(matching({})).toEqual(['ASICS', 'Hoka', 'New Balance'])
  })

  it('filters by each field, and a shoe with an unknown value matches no filter on it', () => {
    expect(matching({ price: '12000-16000' })).toEqual(['ASICS'])
    expect(matching({ brand: 'new-balance' })).toEqual(['New Balance'])
    expect(matching({ newReleases: true })).toEqual(['ASICS'])
    expect(matching({ india: 'not-sold' })).toEqual(['Hoka'])
    expect(matching({ support: 'neutral' })).toEqual(['ASICS', 'Hoka'])
  })

  it('combines filters', () => {
    expect(matching({ category: 'road-daily', india: 'sold', newReleases: true, price: '12000-16000', brand: 'asics' })).toEqual(['ASICS'])
    expect(matching({ category: 'trail', india: 'sold' })).toEqual([])
  })

  it('names the active filters in reading order', () => {
    const listed = shoeBrandsOf(['Hoka'])
    expect(shoeFilterLabels({ category: 'trail', support: null, price: '16000-plus', brand: 'hoka', newReleases: true, india: 'not-sold' }, listed)).toEqual([
      'Trail',
      '₹16,000 and over',
      'Hoka',
      'New releases',
      'Not sold in India yet',
    ])
    expect(shoeFilterLabels(NO_SHOE_FILTERS, listed)).toEqual([])
  })
})
