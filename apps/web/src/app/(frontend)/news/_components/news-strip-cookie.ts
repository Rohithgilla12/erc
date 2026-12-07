/**
 * Remembers which items a visitor closed the home page news strip on, as their ids joined by dots. It holds nothing
 * about the visitor and lasts as long as the strip's window, so newer news brings the strip back.
 */
export const NEWS_STRIP_COOKIE = 'erc_news_closed'
export const NEWS_STRIP_COOKIE_MAX_AGE_S = 2 * 24 * 60 * 60

export const closedIdsOf = (value: string | undefined): Set<number> =>
  new Set(
    (value ?? '')
      .split('.')
      .filter((part) => /^\d{1,10}$/.test(part))
      .map(Number),
  )
