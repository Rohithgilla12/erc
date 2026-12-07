import type { Metadata } from 'next'

import { LatestNews, RacesNearYou } from './_pages/home-sections'
import { SitePageView, sitePageMetadata } from './_pages/site-page'
import { NewsStrip } from './news/_components/news-strip'

export const generateMetadata = (): Promise<Metadata> => sitePageMetadata('home')

export default function HomePage() {
  return (
    <>
      <NewsStrip />
      <SitePageView slug="home">
        <RacesNearYou />
        <LatestNews />
      </SitePageView>
    </>
  )
}
