'use client'

import { usePathname } from 'next/navigation'
import React, { useEffect, useRef } from 'react'

import { CLUB_NAV_SECTIONS, isCurrentSection, PRIMARY_NAV_SECTIONS } from './site-nav'

// The phone nav fades out over its last 15% (`.site-nav` in styles.css), so a current link there reads as hidden.
const CLEAR_WIDTH = 0.85

export function SiteNavLinks() {
  const pathname = usePathname()
  const current = useRef<HTMLAnchorElement>(null)

  // For browsers without CSS scroll-initial-target (see styles.css); where it works, the link is already clear and this does nothing.
  useEffect(() => {
    const link = current.current
    const nav = link?.parentElement
    if (!link || !nav || nav.scrollWidth <= nav.clientWidth) return
    const start = link.getBoundingClientRect().left - nav.getBoundingClientRect().left
    if (start >= 0 && start + link.offsetWidth <= nav.clientWidth * CLEAR_WIDTH) return
    nav.scrollTo({ left: nav.scrollLeft + start - (nav.clientWidth - link.offsetWidth) / 2, behavior: 'instant' })
  }, [pathname])

  return PRIMARY_NAV_SECTIONS.map(({ href, label }) => {
    const isCurrent = isCurrentSection(pathname, href)
    return (
      <a key={href} ref={isCurrent ? current : undefined} href={href} aria-current={isCurrent ? 'page' : undefined}>
        {label}
      </a>
    )
  })
}

export function ClubNavMenu() {
  const pathname = usePathname()
  const detailsRef = useRef<HTMLDetailsElement>(null)
  const isClubPage = CLUB_NAV_SECTIONS.some(({ href }) => isCurrentSection(pathname, href))

  useEffect(() => {
    const el = detailsRef.current
    if (!el) return
    const onPointerDown = (event: PointerEvent) => {
      if (el.open && event.target instanceof Node && !el.contains(event.target)) {
        el.open = false
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && el.open) el.open = false
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return (
    <details ref={detailsRef} className="nav-more" data-active={isClubPage ? 'true' : undefined}>
      <summary className="nav-more-toggle" aria-label="Club info and contact">
        <span>Club</span>
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </summary>
      <div className="nav-more-menu">
        {CLUB_NAV_SECTIONS.map(({ href, label }) => {
          const isCurrent = isCurrentSection(pathname, href)
          return (
            <a key={href} href={href} aria-current={isCurrent ? 'page' : undefined}>
              {label}
            </a>
          )
        })}
      </div>
    </details>
  )
}
