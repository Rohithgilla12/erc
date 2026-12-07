/** The one list of top-level sections. Header, footer and sitemap read it, so adding a section is one line. */
export const SITE_SECTIONS = [
  { href: '/races', label: 'Races' },
  { href: '/news', label: 'News' },
  { href: '/learn', label: 'Learn' },
  { href: '/videos', label: 'Videos' },
  { href: '/plans', label: 'Training plans' },
  { href: '/shoes', label: 'Shoes' },
  { href: '/gear', label: 'Gear' },
  { href: '/athletes', label: 'Athletes' },
  { href: '/coaching', label: 'Coaching' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
] as const

export const CLUB = {
  name: 'Endurance Run Club',
  shortName: 'ERC',
  tagline: 'Run far. Run strong. Run smart.',
  description:
    'A focused community of runners committed to discipline, consistency, and structured training. We train smart, support each other, and work towards endurance goals — together.',
  motto: 'Show up. Do the work. Become stronger.',
  instagramUrl: 'https://www.instagram.com/endurancerunclubindia/',
} as const

/** Linked from the footer, both forms, and the confirmation email. Change `updated` whenever the notice's text changes. */
export const PRIVACY_NOTICE = { href: '/privacy', updated: '2026-11-27T18:00:00+05:30' } as const

export const isCurrentSection = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`)
