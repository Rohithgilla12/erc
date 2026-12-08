import type { Metadata, Viewport } from 'next'
import Image from 'next/image'
import React from 'react'

import { siteConfig } from '@/site-config'

import { Analytics } from './analytics'
import { NewsletterSignup } from './newsletter/_components/newsletter-signup'
import { FEED_PATH, FEED_TITLE } from './learn/_components/feed'
import { MemberNav } from './member-nav'
import { CLUB, PRIVACY_NOTICE, SITE_SECTIONS } from './site-nav'
import { ClubNavMenu, SiteNavLinks } from './site-nav-links'
import './styles.css'

export const metadata: Metadata = {
  metadataBase: siteConfig().siteUrl,
  title: { default: CLUB.name, template: `%s | ${CLUB.name}` },
  description: CLUB.description,
  applicationName: CLUB.name,
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f6f2' },
    { media: '(prefers-color-scheme: dark)', color: '#10100f' },
  ],
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const { children } = props

  return (
    <html lang="en">
      <head>
        {/* Not metadata `alternates.types`: a page that sets `alternates` for its canonical link replaces the layout's whole object. */}
        <link rel="alternate" type="application/rss+xml" href={FEED_PATH} title={FEED_TITLE} />
      </head>
      <body>
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <header className="site-header">
          <div className="site-header-inner">
            <a className="brand" href="/">
              <Image className="brand-mark" src="/brand/erc-mark.png" alt="" width={97} height={40} priority unoptimized />
              <span className="brand-name-full">{CLUB.name}</span>
              <span className="brand-name-short">{CLUB.shortName}</span>
            </a>
            <div className="site-header-actions">
              <ClubNavMenu />
              <MemberNav />
            </div>
            <nav className="site-nav" aria-label="Site">
              <SiteNavLinks />
            </nav>
          </div>
        </header>
        <main id="content">{children}</main>
        <footer className="site-footer">
          <div className="site-footer-inner">
            <NewsletterSignup />
            <div className="site-footer-grid">
              <div className="site-footer-brand">
                <p className="site-footer-name">{CLUB.name}</p>
                <p className="tagline">{CLUB.motto}</p>
                <p className="site-footer-tagline">{CLUB.tagline}</p>
              </div>
              <nav className="site-footer-nav" aria-label="Footer">
                {SITE_SECTIONS.map(({ href, label }) => (
                  <a key={href} href={href}>
                    {label}
                  </a>
                ))}
                <a href={CLUB.instagramUrl} rel="me noopener">
                  Instagram
                </a>
                <a href={PRIVACY_NOTICE.href}>Privacy</a>
              </nav>
            </div>
            <div className="site-footer-bottom">
              <p>{CLUB.name}</p>
              <div className="site-footer-feeds">
                <a href="/learn/rss.xml">Articles RSS</a>
                <a href="/news/rss.xml">News RSS</a>
              </div>
            </div>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  )
}
