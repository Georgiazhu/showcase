import { backToProjectUrl } from '../data/selection.js'
/**
 * The loading and message states of the Showcase page, in the Portal style (cool canvas, white hairline cards). Nothing here shows
 * products and no empty-list message: it is what the page looks like until the data is there.
 *  - NavPlaceholder: the Portal bar before the session answer (logo only).
 *  - BarPlaceholder: the project bar of project mode while the project loads (back link, title and dots as grey bars).
 *  - GridSkeleton: grey product cards. aria-busy with one status line for screen readers.
 *  - ProjectNotice: why the project cannot be shown (not found, no access, not published, load error).
 * Every value is rendered as React text (escaped).
 */
export function NavPlaceholder() {
  return (
    <div className="pn-bar border-b bg-white" data-nav-placeholder>
      <div className="mx-auto flex h-[60px] max-w-[1400px] items-center gap-10 px-8">
        <img src="/cyndi-logo-mark-v5.png" alt="Cyndi" className="block h-7 w-auto" />
        <img src="/cyndi-logo-word-v5.png" alt="Cyndiglobal" className="block h-7 w-auto" />
      </div>
    </div>
  )
}
export function BarPlaceholder({ projectNo, backUrl }) {
  return (
    <div className="border-b border-stone-200 bg-white" data-project-bar data-project-loading>
      <div className="pm-barin mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 lg:px-10">
        <a href={backUrl || backToProjectUrl(projectNo)} className="pm-back" aria-label={`Back to ${projectNo}`}>← {projectNo}</a>
        <span className="sc-skel motion-safe:animate-pulse h-4 w-48 rounded" aria-hidden="true" />
        <span className="sc-skel motion-safe:animate-pulse h-3 w-28 rounded-full" aria-hidden="true" />
        <span className="sr-only" role="status">Loading project {projectNo}…</span>
      </div>
    </div>
  )
}
export function GridSkeleton({ label = 'Loading products…', count = 8 }) {
  return (
    <div className="showcase-products-wrapper mx-auto max-w-[1400px] px-5 pb-24 pt-10 lg:px-10" aria-busy="true" data-grid-skeleton>
      <span className="sr-only" role="status">{label}</span>
      <div className="sc-skel motion-safe:animate-pulse mb-5 h-6 w-44 rounded" aria-hidden="true" />
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="rounded-[14px] border border-stone-200 bg-white p-3">
            <div className="sc-skel motion-safe:animate-pulse aspect-[4/3] w-full rounded-lg" />
            <div className="sc-skel motion-safe:animate-pulse mt-3 h-4 w-3/4 rounded" />
            <div className="sc-skel motion-safe:animate-pulse mt-2 h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
    </div>
  )
}
const NOTICE = {
  notfound: { title: 'Project not found', text: 'This project was not found. It may have been removed, or it belongs to another company.', role: 'alert' },
  denied: { title: 'No access to this project', text: 'This account cannot open the project Showcase. Ask your company admin for access.', role: 'alert' },
  unpublished: { title: 'Showcase not published yet', text: 'Cyndi is preparing the list for this project. You can pick products as soon as it is published.', role: 'status' },
  error: { title: 'Could not load this project', text: 'Nothing was changed. Try again in a moment.', role: 'alert' },
}
export function ProjectNotice({ status, projectNo, backUrl, onRetry }) {
  const n = NOTICE[status] || NOTICE.error
  return (
    <div className="mx-auto max-w-[1400px] px-5 py-16 lg:px-10" data-project-notice={status}>
      <div className="mx-auto max-w-md rounded-[14px] border border-stone-200 bg-white p-6 text-center" role={n.role}>
        <h1 className="text-[18px] font-semibold text-stone-900">{n.title}</h1>
        <p className="mt-2 text-[13px] text-stone-500">{projectNo ? `${projectNo}. ` : ''}{n.text}</p>
        <div className="mt-4 flex justify-center gap-2">
          {status === 'error' && onRetry ? (
            <button type="button" onClick={onRetry} className="sc-primary rounded-full px-4 py-1.5 text-[12px] font-medium">Retry</button>
          ) : null}
          <a href={backUrl || backToProjectUrl(projectNo)} className="pm-back">← Back to {projectNo}</a>
        </div>
      </div>
    </div>
  )
}
