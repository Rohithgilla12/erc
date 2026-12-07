import { firstOf } from './form-fields'
import { parseSlug, type LocalDate } from './primitives'
import { parseShoeCategory, parseShoeSupport, SHOE_CATEGORIES, SHOE_SUPPORT, type ShoeCategory, type ShoeSpecRow, type ShoeSupport } from './reviews'

/** Bands of the Indian MRP in rupees. A band runs from its floor up to, but not including, the next band's floor. */
export const SHOE_PRICE_BANDS = [
  { key: 'under-8000', label: 'Under ₹8,000', floor: 0 },
  { key: '8000-12000', label: '₹8,000 to ₹12,000', floor: 8000 },
  { key: '12000-16000', label: '₹12,000 to ₹16,000', floor: 12000 },
  { key: '16000-plus', label: '₹16,000 and over', floor: 16000 },
] as const
export type ShoePriceBand = (typeof SHOE_PRICE_BANDS)[number]['key']

export const parseShoePriceBand = (raw: unknown): ShoePriceBand | null => SHOE_PRICE_BANDS.find(({ key }) => key === firstOf(raw))?.key ?? null

export const priceBandOf = (mrpInr: number | null): ShoePriceBand | null =>
  mrpInr === null || mrpInr < 0 ? null : ([...SHOE_PRICE_BANDS].reverse().find(({ floor }) => mrpInr >= floor)?.key ?? null)

/** Unknown is no value at all, so a shoe nobody has checked never claims either. */
export const INDIA_AVAILABILITY = [
  { key: 'sold', label: 'Sold in India' },
  { key: 'not-sold', label: 'Not sold in India yet' },
] as const
export type IndiaAvailability = (typeof INDIA_AVAILABILITY)[number]['key']

export const parseIndiaAvailability = (raw: unknown): IndiaAvailability | null => INDIA_AVAILABILITY.find(({ key }) => key === firstOf(raw))?.key ?? null

export const NEW_RELEASE_MONTHS = 6

/** The same day some months earlier; a day the earlier month lacks falls back to its last day, so 31 August less 6 months is 28 February. */
export const monthsBefore = (date: LocalDate, months: number): LocalDate => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  const index = year * 12 + (month - 1) - months
  const earlierYear = Math.floor(index / 12)
  const earlierMonth = index - earlierYear * 12 + 1
  const pad = (value: number, width: number) => String(value).padStart(width, '0')
  return `${pad(earlierYear, 4)}-${pad(earlierMonth, 2)}-${pad(Math.min(day, daysIn(earlierYear, earlierMonth)), 2)}` as LocalDate
}

const daysIn = (year: number, month: number) => {
  const lastDay = new Date(0)
  lastDay.setUTCFullYear(year, month, 0)
  return lastDay.getUTCDate()
}

/** Released on or before today and no more than six months ago. A date still to come is not a release yet. */
export const isNewRelease = (releasedOn: LocalDate | null, today: LocalDate): boolean =>
  releasedOn !== null && releasedOn <= today && releasedOn >= monthsBefore(today, NEW_RELEASE_MONTHS)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const

const partsOf = (date: LocalDate) => {
  const [year = '', month = '', day = ''] = date.split('-')
  return { year, month: MONTHS[Number(month) - 1] ?? month, day: String(Number(day)) }
}

/** 7 December 2026 */
export const formatLongDate = (date: LocalDate): string => {
  const { year, month, day } = partsOf(date)
  return `${day} ${month} ${year}`
}

/** December 2026. Release dates are shown to the month, since brands often give no more than that. */
export const formatMonthYear = (date: LocalDate): string => {
  const { year, month } = partsOf(date)
  return `${month} ${year}`
}

/** Whole rupees with Indian digit grouping: ₹14,999 and ₹1,24,999. */
export const formatInr = (rupees: number): string => {
  const digits = String(Math.round(Math.abs(rupees)))
  const lastThree = digits.slice(-3)
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',')
  return `${rupees < 0 ? '-' : ''}₹${rest ? `${rest},${lastThree}` : lastThree}`
}

export const mrpLabel = (mrpInr: number): string => `MRP ${formatInr(mrpInr)}`

export type ShoeMarket = {
  mrpInr: number | null
  priceCheckedOn: LocalDate | null
  releasedOn: LocalDate | null
  availableInIndia: IndiaAvailability | null
}

const availabilityLabel = (availability: IndiaAvailability) => INDIA_AVAILABILITY.find(({ key }) => key === availability)?.label ?? availability

/** The price and availability rows a shoe has values for; an unknown value leaves its row out. */
export const shoeMarketRows = (market: ShoeMarket): ShoeSpecRow[] => {
  const rows: (ShoeSpecRow | null)[] = [
    market.releasedOn ? { label: 'Released', value: formatMonthYear(market.releasedOn) } : null,
    market.mrpInr === null
      ? null
      : { label: 'MRP', value: market.priceCheckedOn ? `${formatInr(market.mrpInr)}, checked on ${formatLongDate(market.priceCheckedOn)}` : formatInr(market.mrpInr) },
    market.availableInIndia ? { label: 'In India', value: availabilityLabel(market.availableInIndia) } : null,
  ]
  return rows.filter((row) => row !== null)
}

const PUBLISHERS: Readonly<Record<string, string>> = {
  'runrepeat.com': 'RunRepeat',
  'rtings.com': 'RTINGS.com',
  'believeintherun.com': 'Believe in the Run',
  'doctorsofrunning.com': 'Doctors of Running',
  'runningwarehouse.com': 'Running Warehouse',
}

/** The publisher's name for a link: a known name, else the bare host. Null for anything that is not an http(s) link. */
export const publisherOf = (href: string): string | null => {
  const host = /^https?:\/\/(?:www\.)?([^/?#:\s]+)/i.exec(href)?.[1]?.toLowerCase()
  return host ? (PUBLISHERS[host] ?? host) : null
}

export const labReviewLabel = (href: string): string => `Read the lab review on ${publisherOf(href) ?? 'the publisher’s site'}`

/** A brand as a URL value: ASICS is `asics`, New Balance is `new-balance`. */
export const brandKeyOf = (brand: string): string =>
  brand
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export type ShoeBrand = { key: string; label: string }

/** Each brand once, in alphabetical order whatever its capitals, keeping the first spelling seen. */
export const shoeBrandsOf = (brands: readonly string[]): ShoeBrand[] => {
  const byKey = new Map<string, string>()
  for (const label of brands) {
    const key = brandKeyOf(label)
    if (key && !byKey.has(key)) byKey.set(key, label)
  }
  return [...byKey].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, 'en', { sensitivity: 'base' }))
}

export type ShoeFilters = {
  category: ShoeCategory | null
  support: ShoeSupport | null
  price: ShoePriceBand | null
  /** A key from `brandKeyOf`. */
  brand: string | null
  newReleases: boolean
  india: IndiaAvailability | null
}

export const NO_SHOE_FILTERS: ShoeFilters = { category: null, support: null, price: null, brand: null, newReleases: false, india: null }

/** Reads `/shoes` query parameters. A brand counts only when it is one of `brandKeys`, the brands actually listed. */
export const parseShoeFilters = (params: Readonly<Record<string, unknown>>, brandKeys: readonly string[]): ShoeFilters => {
  const brand = parseSlug(firstOf(params.brand))
  return {
    category: parseShoeCategory(params.category),
    support: parseShoeSupport(params.support),
    price: parseShoePriceBand(params.price),
    brand: brand.ok && brandKeys.includes(brand.value) ? brand.value : null,
    newReleases: firstOf(params.release) === 'new',
    india: parseIndiaAvailability(params.india),
  }
}

/** The list URL for some filters, with its parameters always in the same order so equal filters give equal links. */
export const shoesHref = (filters: ShoeFilters): string => {
  const pairs: [string, string | null][] = [
    ['category', filters.category],
    ['support', filters.support],
    ['price', filters.price],
    ['brand', filters.brand],
    ['release', filters.newReleases ? 'new' : null],
    ['india', filters.india],
  ]
  const query = pairs.flatMap(([name, value]) => (value === null ? [] : [`${name}=${encodeURIComponent(value)}`]))
  return query.length === 0 ? '/shoes' : `/shoes?${query.join('&')}`
}

export const hasShoeFilters = (filters: ShoeFilters): boolean => shoesHref(filters) !== '/shoes'

/** What a shoe in the list needs for filtering. */
export type ShoeListing = { brand: string; category: ShoeCategory; support: ShoeSupport | null } & Pick<ShoeMarket, 'mrpInr' | 'releasedOn' | 'availableInIndia'>

export const matchesShoeFilters = (shoe: ShoeListing, filters: ShoeFilters, today: LocalDate): boolean =>
  (filters.category === null || shoe.category === filters.category) &&
  (filters.support === null || shoe.support === filters.support) &&
  (filters.price === null || priceBandOf(shoe.mrpInr) === filters.price) &&
  (filters.brand === null || brandKeyOf(shoe.brand) === filters.brand) &&
  (!filters.newReleases || isNewRelease(shoe.releasedOn, today)) &&
  (filters.india === null || shoe.availableInIndia === filters.india)

const labelIn = <K extends string>(list: readonly { key: K; label: string }[], key: K) => list.find((item) => item.key === key)?.label ?? key

/** The active filters in words, for the line above the results. */
export const shoeFilterLabels = (filters: ShoeFilters, brands: readonly ShoeBrand[]): string[] =>
  [
    filters.category ? labelIn(SHOE_CATEGORIES, filters.category) : null,
    filters.support ? labelIn(SHOE_SUPPORT, filters.support) : null,
    filters.price ? labelIn(SHOE_PRICE_BANDS, filters.price) : null,
    filters.brand ? (brands.find(({ key }) => key === filters.brand)?.label ?? filters.brand) : null,
    filters.newReleases ? 'New releases' : null,
    filters.india ? labelIn(INDIA_AVAILABILITY, filters.india) : null,
  ].filter((label) => label !== null)
