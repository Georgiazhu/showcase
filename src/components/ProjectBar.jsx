import ProjectHeaderBar from './ProjectHeaderBar.jsx'
import { CONFIRMED_TEXT, backToProjectUrl } from '../data/selection.js'
/**
 * The ONE project bar under the Portal navigation (the only sticky bar besides it).
 *  - project mode (?project=): left "← PRJ-.." back link, the project title (truncated) and the read-only mini stepper; right the search field and
 *    "Shortlist (n)" (opens the Shortlist drawer). No project switcher: the project is chosen in the Portal. While the project is not ready,
 *    the back link and a short message are shown.
 *  - no project (the Catalog): no bar at all. The project is chosen in the Portal.
 * Every value is rendered as React text (escaped); links are built from a validated project number.
 */
export default function ProjectBar({
  editor, ctx, projectNo, backUrl, onRetry, search = null, shortlist = null,
}) {

  // While the project is not ready (loading, not found, not published...) the way back to the Portal is still there.
  const waitingBack = projectNo && ctx?.status !== 'ready'
    ? <a href={backUrl || backToProjectUrl(projectNo)} className="pm-back" aria-label={`Back to ${projectNo}`}>← {projectNo}</a>
    : null
  const shell = (children, tone = 'plain') => (
    <div className={`border-b ${tone === 'warn' ? 'border-[#e8c9b0] bg-[#fdf3ea]' : 'border-stone-200 bg-white'}`} data-project-bar>
      <div className="pm-barin mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 lg:px-10">{waitingBack}{children}</div>
    </div>
  )
  const actions = (
    <div className="pm-actions ml-auto flex shrink-0 items-center gap-2">
      {search && (
        <input type="search" value={search.value} onChange={(e) => search.onChange(e.target.value)} placeholder="Search products" aria-label="Search products"
          className="sc-search w-40 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-[12px] text-stone-900 sm:w-52" />
      )}
      {shortlist && (
        <button type="button" onClick={shortlist.onOpen} className="sc-shortlist-btn rounded-full bg-[#C4763B] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#A85E2C]">
          Shortlist ({shortlist.count})
        </button>
      )}
    </div>
  )
  const status = ctx?.status || (projectNo ? 'loading' : '')

  if (!editor) {
    if (!projectNo) return null
    if (status !== 'ready') {
      if (status === 'notfound') return shell(<span className="text-[12px] font-medium text-[#b7410e]" role="alert">This project was not found.</span>, 'warn')
      if (status === 'unpublished') return shell(<span className="text-[12px] text-stone-600" role="status">The Showcase for project {projectNo} is not published yet.</span>)
      if (status === 'denied') return shell(<span className="text-[12px] font-medium text-[#b7410e]" role="alert">This account cannot open the project Showcase.</span>, 'warn')
      if (status === 'error') {
        return shell(
          <>
            <span className="text-[12px] font-medium text-[#b7410e]" role="alert">Could not load this project. Nothing was changed.</span>
            {onRetry ? <button type="button" onClick={onRetry} className="rounded-full border border-[#e07a3a] px-3 py-1 text-[12px] font-medium text-[#b7410e] transition hover:bg-[#e07a3a] hover:text-white">Retry</button> : null}
          </>,
          'warn',
        )
      }
      return shell(<span className="text-[12px] text-stone-500" role="status">Loading project {projectNo}…</span>)
    }
    return shell(
      <>
        <ProjectHeaderBar projectNo={projectNo} title={ctx.title} steps={ctx.steps} backUrl={backUrl} />
        {actions}
      </>,
    )
  }

  const confirmed = ctx?.sheet?.status === 'confirmed'
  if (!projectNo) return null // the Catalog has no project bar
  if (status === 'loading') return shell(<span className="text-[12px] text-stone-500" role="status">Loading project {projectNo}…</span>)
  if (status === 'notfound' || status === 'error' || status === 'denied') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="alert">
          {status === 'notfound' ? 'This project was not found.' : status === 'denied' ? 'This account cannot pick products for a project.' : 'Could not load this project. Nothing was changed.'}
        </span>
        {status === 'error' ? (
          <button type="button" onClick={onRetry} className="rounded-full border border-[#e07a3a] px-3 py-1 text-[12px] font-medium text-[#b7410e] transition hover:bg-[#e07a3a] hover:text-white">
            Retry
          </button>
        ) : null}
      </>,
      'warn',
    )
  }
  if (status === 'unpublished') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="status">
          Cyndi is preparing the list for {projectNo}. You can pick as soon as it is published.
        </span>
      </>,
      'warn',
    )
  }
  return shell(
    <>
      <ProjectHeaderBar projectNo={projectNo} title={ctx.title} steps={ctx.steps} backUrl={backUrl} />
      {confirmed ? (
        <span className="rounded-full bg-[#fdf3ea] px-2.5 py-1 text-[11px] font-medium text-[#b7410e]" role="status">{CONFIRMED_TEXT}</span>
      ) : null}
      {actions}
    </>,
  )
}
