/**
 * Videos are hidden until the library has real videos. This one switch takes the section out of the nav and sitemap,
 * makes `/videos` and every video page a 404, and drops videos from related links and article bodies. The collection
 * and its admin stay as they are; set it to true to bring everything back.
 */
export const VIDEOS_LIVE: boolean = false

/** The one list of top-level sections. Header, footer and sitemap read it, so adding a section is one line. */
export const SITE_SECTIONS = [
  { href: '/races', label: 'Races' },
  { href: '/news', label: 'News' },
  { href: '/learn', label: 'Learn' },
  ...(VIDEOS_LIVE ? [{ href: '/videos', label: 'Videos' } as const] : []),
  { href: '/plans', label: 'Training plans' },
  { href: '/shoes', label: 'Shoes' },
  { href: '/gear', label: 'Gear' },
  { href: '/athletes', label: 'Athletes' },
  { href: '/coaching', label: 'Coaching' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
] as const

const CLUB_HREFS = new Set<string>(['/about', '/contact'])

export const PRIMARY_NAV_SECTIONS = SITE_SECTIONS.filter(({ href }) => !CLUB_HREFS.has(href))
export const CLUB_NAV_SECTIONS = SITE_SECTIONS.filter(({ href }) => CLUB_HREFS.has(href))

export const CLUB = {
  name: 'Endurance Run Club',
  shortName: 'ERC',
  tagline: 'Run far. Run strong. Run smart.',
  description:
    'A focused community of runners committed to discipline, consistency, and structured training. We train smart, support each other, and work towards endurance goals \u2014 together.',
  motto: 'Show up. Do the work. Become stronger.',
  instagramUrl: 'https://www.instagram.com/endurancerunclubindia/',
  email: 'endurancerunclubindia@gmail.com',
  /** Shown as `phoneDisplay`; `phone` is the E.164 form for `tel:` links and structured data. */
  phone: '+919989012939',
  phoneDisplay: '+91 99890 12939',
} as const

/** Linked from the footer, both forms, and the confirmation email. Change `updated` whenever the notice's text changes. */
export const PRIVACY_NOTICE = { href: '/privacy', updated: '2026-12-08T12:00:00+05:30' } as const

export const isCurrentSection = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
