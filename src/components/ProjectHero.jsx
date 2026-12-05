import { Icon } from './PortalNav.jsx'
/**
 * The slim summary line of the Showcase in project mode (the project title and number are in the project bar): the numbers of this showcase on the left
 * ("6 products · 4 categories · Delivery target ... · Curated by Cyndi ..."), "Your Shortlist: ..." on the right. Missing parts are left out.
 * left = [text], right = text or ''.
 */
export default function ProjectHero({ left = [], right = '' }) {
  const parts = left.filter(Boolean)
  return (
    <section className="pm-summary" aria-label="Project Showcase summary">
      <div className="pm-summary-in mx-auto max-w-[1400px] px-5 lg:px-10">
        <p>{parts.join(' · ')}</p>
        {right ? <p>{right}</p> : null}
      </div>
    </section>
  )
}
export function PriceNotice() {
  return (
    <div className="pm-notice" role="note">
      <Icon name="file" />
      <span>Prices are indicative unit prices, pre-tax and pre-shipping, and may change without notice.</span>
    </div>
  )
}
/** The category pills directly under the project cover (not sticky): jump links to the category sections. */
export function CategoryPills({ categories = [] }) {
  if (!categories.length) return null
  return (
    <nav className="pm-pills" aria-label="Categories">
      <ul className="mx-auto flex max-w-[1400px] flex-wrap gap-2 px-5 pt-4 lg:px-10">
        {categories.map((c) => (
          <li key={c.id}><a href={`#${c.id}`} className="pm-pill">{c.name}</a></li>
        ))}
      </ul>
    </nav>
  )
}
