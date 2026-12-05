import { Icon } from './PortalNav.jsx'
/**
 * The cover of the Showcase in project mode: this project's own information instead of the shared company cover.
 * eyebrow "Project Showcase", title = project title, subtitle "PRJ-.. · <company>", compact stat tiles.
 * stats = [{ label, value }] (empty values are left out). Compact on purpose: the products start right below.
 */
export default function ProjectHero({ title, projectNo, company, stats }) {
  return (
    <section className="pm-hero" aria-label="Project Showcase">
      <div className="mx-auto max-w-[1400px] px-5 py-6 lg:px-10">
        <p className="pm-eyebrow">Project Showcase</p>
        <h1 className="pm-hero-title">{title || projectNo}</h1>
        <p className="pm-hero-sub">{[projectNo, company].filter(Boolean).join(' · ')}</p>
        <dl className="pm-stats">
          {stats.filter((s) => s.value).map((s) => (
            <div key={s.label} className="pm-stat">
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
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
