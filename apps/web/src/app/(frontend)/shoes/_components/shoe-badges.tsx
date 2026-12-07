/** Text badges, so neither relies on colour. */
export function ShoeBadges({ isNew, notSold }: { isNew: boolean; notSold: boolean }) {
  return (
    <>
      {isNew ? <span className="shoe-badge shoe-badge-new">New release</span> : null}
      {notSold ? <span className="shoe-badge shoe-badge-away">Not sold in India yet</span> : null}
    </>
  )
}
