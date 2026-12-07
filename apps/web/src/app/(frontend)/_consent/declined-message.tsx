import React from 'react'

/** Pages with no health or training advice, so a reader who declined still has somewhere to go. */
const ELSEWHERE = [
  { href: '/races', label: 'Race calendar' },
  { href: '/news', label: 'Running news' },
  { href: '/athletes', label: 'Club athletes' },
  { href: '/about', label: 'About the club' },
  { href: '/contact', label: 'Contact us' },
] as const

export function DeclinedMessage({
  headingId,
  headingRef,
  as: Heading = 'h2',
}: {
  headingId: string
  headingRef?: React.Ref<HTMLHeadingElement>
  as?: 'h1' | 'h2'
}) {
  return (
    <>
      <Heading id={headingId} ref={headingRef} tabIndex={-1}>
        Not shown
      </Heading>
      <p>
        You chose not to accept the disclaimer, so we have not shown this page. Our articles and training plans all carry it,
        because they touch on health. You are welcome to look around the rest of the site.
      </p>
      <ul className="consent-elsewhere">
        {ELSEWHERE.map(({ href, label }) => (
          <li key={href}>
            <a href={href}>{label}</a>
          </li>
        ))}
      </ul>
    </>
  )
}
