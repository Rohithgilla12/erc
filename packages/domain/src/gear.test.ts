import { describe, expect, it } from 'vitest'

import { GEAR_CATEGORIES, gearBuyHref, gearNeedsCaution, groupGearByCategory, parseGearCategory, parseGearPriceBand } from './gear'

describe('gear categories', () => {
  it('parses known keys only', () => {
    expect(parseGearCategory('energy-gels')).toBe('energy-gels')
    expect(parseGearCategory('Energy gels')).toBeNull()
    expect(parseGearCategory(['energy-gels'])).toBeNull()
    expect(parseGearCategory(undefined)).toBeNull()
  })

  it('asks for a caution on gels, electrolytes and supports only', () => {
    const cautioned = GEAR_CATEGORIES.filter(({ key }) => gearNeedsCaution(key)).map(({ key }) => key)
    expect(cautioned).toEqual(['energy-gels', 'electrolytes', 'ankle-supports'])
  })

  it('has unique keys and labels', () => {
    expect(new Set(GEAR_CATEGORIES.map(({ key }) => key)).size).toBe(GEAR_CATEGORIES.length)
    expect(new Set(GEAR_CATEGORIES.map(({ label }) => label)).size).toBe(GEAR_CATEGORIES.length)
  })
})

describe('parseGearPriceBand', () => {
  it('parses known bands only', () => {
    expect(parseGearPriceBand('500-1500')).toBe('500-1500')
    expect(parseGearPriceBand('1000')).toBeNull()
    expect(parseGearPriceBand(null)).toBeNull()
  })
})

describe('gearBuyHref', () => {
  it('tags a retailer link with the gear campaign and the item', () => {
    expect(gearBuyHref('https://www.decathlon.in/p/8958758/energy-gel', 'decathlon-energy-gel-espresso')).toBe(
      'https://www.decathlon.in/p/8958758/energy-gel?utm_source=endurancerunclub&utm_medium=gear-buy&utm_campaign=gear&utm_content=decathlon-energy-gel-espresso',
    )
  })

  it('keeps a retailer query string', () => {
    expect(gearBuyHref('https://example.in/item?variant=2', 'x')).toBe(
      'https://example.in/item?variant=2&utm_source=endurancerunclub&utm_medium=gear-buy&utm_campaign=gear&utm_content=x',
    )
  })
})

describe('groupGearByCategory', () => {
  it('groups in category order, keeps item order, and skips empty categories', () => {
    const items = [
      { slug: 'b', category: 'electrolytes' as const },
      { slug: 'a', category: 'waist-belts' as const },
      { slug: 'c', category: 'electrolytes' as const },
    ]
    expect(groupGearByCategory(items)).toEqual([
      { category: 'waist-belts', label: 'Waist belts', items: [items[1]] },
      { category: 'electrolytes', label: 'Electrolytes', items: [items[0], items[2]] },
    ])
  })

  it('returns nothing for no items', () => {
    expect(groupGearByCategory([])).toEqual([])
  })
})
