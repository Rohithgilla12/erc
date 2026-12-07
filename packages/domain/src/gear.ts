import { withUtm } from './outbound'

/**
 * Gear categories in the order the gear page lists them: carrying water and fuel first, then clothing, skin, supports
 * and shoe care. `needsCaution` marks the categories whose items must carry a caution before they can be published.
 */
export const GEAR_CATEGORIES = [
  { key: 'waist-belts', label: 'Waist belts', needsCaution: false },
  { key: 'hydration-vests', label: 'Hydration packs and vests', needsCaution: false },
  { key: 'bottles', label: 'Handheld bottles and holders', needsCaution: false },
  { key: 'energy-gels', label: 'Energy gels', needsCaution: true },
  { key: 'electrolytes', label: 'Electrolytes', needsCaution: true },
  { key: 'tees', label: 'Tees', needsCaution: false },
  { key: 'shorts', label: 'Shorts', needsCaution: false },
  { key: 'socks', label: 'Socks', needsCaution: false },
  { key: 'caps-visors', label: 'Caps and visors', needsCaution: false },
  { key: 'headbands', label: 'Headbands', needsCaution: false },
  { key: 'sunscreen', label: 'Sunscreen', needsCaution: false },
  { key: 'anti-chafing', label: 'Anti-chafing balms and gels', needsCaution: false },
  { key: 'ankle-supports', label: 'Ankle bands and supports', needsCaution: true },
  { key: 'shoe-care', label: 'Shoe repair and care', needsCaution: false },
] as const
export type GearCategory = (typeof GEAR_CATEGORIES)[number]['key']

export const parseGearCategory = (raw: unknown): GearCategory | null =>
  typeof raw === 'string' ? (GEAR_CATEGORIES.find(({ key }) => key === raw)?.key ?? null) : null

export const gearCategoryLabel = (category: GearCategory): string => GEAR_CATEGORIES.find(({ key }) => key === category)?.label ?? category

/** Gels, electrolytes and supports are published only with a caution that says when to check with a coach or doctor. */
export const gearNeedsCaution = (category: GearCategory): boolean => GEAR_CATEGORIES.some(({ key, needsCaution }) => key === category && needsCaution)

/** A rough band rather than a price: prices move every week, and a band stays true long enough to be worth printing. */
export const GEAR_PRICE_BANDS = [
  { key: 'under-500', label: 'Under ₹500' },
  { key: '500-1500', label: '₹500 to ₹1,500' },
  { key: '1500-3000', label: '₹1,500 to ₹3,000' },
  { key: '3000-6000', label: '₹3,000 to ₹6,000' },
  { key: 'over-6000', label: 'Over ₹6,000' },
] as const
export type GearPriceBand = (typeof GEAR_PRICE_BANDS)[number]['key']

export const parseGearPriceBand = (raw: unknown): GearPriceBand | null =>
  typeof raw === 'string' ? (GEAR_PRICE_BANDS.find(({ key }) => key === raw)?.key ?? null) : null

export const gearPriceBandLabel = (band: GearPriceBand): string => GEAR_PRICE_BANDS.find(({ key }) => key === band)?.label ?? band

/** A retailer's page for an item, tagged so the retailer can see the visit came from the gear page. */
export const gearBuyHref = (url: string, slug: string): string => withUtm(url, { medium: 'gear-buy', campaign: 'gear', content: slug })

/** Items grouped under their category in `GEAR_CATEGORIES` order, keeping each group's order and skipping empty groups. */
export const groupGearByCategory = <T extends { category: GearCategory }>(items: readonly T[]): { category: GearCategory; label: string; items: T[] }[] =>
  GEAR_CATEGORIES.flatMap(({ key, label }) => {
    const inCategory = items.filter((item) => item.category === key)
    return inCategory.length > 0 ? [{ category: key, label, items: inCategory }] : []
  })
