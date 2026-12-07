'use client'

import { ANALYTICS_EVENTS, nearestCity } from '@erc/domain'
import React, { useState, useSyncExternalStore } from 'react'

/** Further than this from every city in the table, the runner is almost certainly outside India. */
const FAR_KM = 300

const noSubscription = () => () => {}
const hasGeolocation = () => 'geolocation' in navigator

type Lookup = { kind: 'idle' } | { kind: 'locating' } | { kind: 'failed'; message: string }

/**
 * Asks the browser where the runner is, picks the nearest city in the table on this device, and submits the city
 * picker with it. The coordinates never leave the browser: only the city's slug is sent, exactly as if it had been
 * chosen from the list. Without JavaScript or geolocation the button never renders and the list is the way in; when
 * the lookup fails the list gets focus.
 */
export function NearMeButton({ selectId }: { selectId: string }) {
  const supported = useSyncExternalStore(noSubscription, hasGeolocation, () => false)
  const [lookup, setLookup] = useState<Lookup>({ kind: 'idle' })
  if (!supported) return null

  const picker = () => document.getElementById(selectId) as HTMLSelectElement | null

  const fallBack = (message: string) => {
    setLookup({ kind: 'failed', message })
    picker()?.focus()
  }

  const locate = () => {
    setLookup({ kind: 'locating' })
    // The browser's timeout only starts once the runner answers the permission prompt, so an ignored prompt needs its own.
    const unanswered = window.setTimeout(() => fallBack('Allow location when your browser asks, or choose your city from the list.'), 20 * 1000)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        window.clearTimeout(unanswered)
        const { city, km } = nearestCity({ lat: coords.latitude, lng: coords.longitude })
        if (km > FAR_KM) return fallBack('You seem to be outside India, so choose a city from the list.')
        const select = picker()
        if (!select?.form) return fallBack('Choose your city from the list.')
        select.value = city.slug
        select.form.requestSubmit()
      },
      (error) => {
        window.clearTimeout(unanswered)
        fallBack(
          error.code === error.PERMISSION_DENIED
            ? 'Location is blocked for this site, so choose your city from the list.'
            : 'Your location is not available right now, so choose your city from the list.',
        )
      },
      // A city is all this needs, so a coarse, recent fix is fine and saves the battery a GPS lock would cost.
      { enableHighAccuracy: false, maximumAge: 10 * 60 * 1000, timeout: 15 * 1000 },
    )
  }

  return (
    <div className="near-me">
      <button
        type="button"
        className="button button-secondary"
        onClick={locate}
        aria-busy={lookup.kind === 'locating'}
        data-umami-event={ANALYTICS_EVENTS.nearMe}
      >
        {lookup.kind === 'locating' ? 'Finding your city…' : 'Races near me'}
      </button>
      <p className="near-me-status" role="status">
        {lookup.kind === 'failed' ? lookup.message : ''}
      </p>
    </div>
  )
}
