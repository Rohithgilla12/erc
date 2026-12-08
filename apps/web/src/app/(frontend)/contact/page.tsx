import { ANALYTICS_EVENTS } from '@erc/domain'
import type { Metadata } from 'next'

import { readyForm } from '@/content/enquiries'

import { SitePageView, sitePageMetadata } from '../_pages/site-page'
import { CLUB } from '../site-nav'

import { EnquiryForm } from './enquiry-form'

import './enquiry-form.css'

type Props = { searchParams: Promise<{ topic?: string | string[] }> }

export const generateMetadata = (): Promise<Metadata> => sitePageMetadata('contact')

export default async function ContactPage({ searchParams }: Props) {
  const { topic } = await searchParams
  return (
    <SitePageView slug="contact">
      <section className="block contact-direct" aria-labelledby="contact-direct-heading">
        <h2 id="contact-direct-heading">Email or call us</h2>
        <ul>
          <li>
            Email:{' '}
            <a href={`mailto:${CLUB.email}`} data-umami-event={ANALYTICS_EVENTS.outbound} data-umami-event-kind="email">
              {CLUB.email}
            </a>
          </li>
          <li>
            Phone:{' '}
            <a href={`tel:${CLUB.phone}`} data-umami-event={ANALYTICS_EVENTS.outbound} data-umami-event-kind="phone">
              {CLUB.phoneDisplay}
            </a>
          </li>
        </ul>
      </section>
      <section id="enquiry" className="block" aria-labelledby="enquiry-heading">
        <h2 id="enquiry-heading">Send us a message</h2>
        <EnquiryForm initial={readyForm(Array.isArray(topic) ? topic[0] : topic)} />
      </section>
    </SitePageView>
  )
}
