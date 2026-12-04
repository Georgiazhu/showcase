import { backToShortlistUrl } from '../data/selection.js'

/**
 * Banner above the catalogue.
 *  - project mode (?project=PRJ-...): "Adding to project <title>" with a "Back to Shortlist" link (D41, the Portal's Shortlist tab opens this page);
 *  - no project: browse-only hint for roles that have a Shortlist (D29).
 * Every value is rendered as React text (escaped); the link target is built from a validated project number.
 */
export default function ProjectBanner({ mode, ctx, projectNo, canEdit, onRetry }) {
  const back = projectNo ? backToShortlistUrl(projectNo) : '/portal/dashboard/#shortlist'
  const shell = (children, tone = 'plain') => (
    <div className={`border-b ${tone === 'warn' ? 'border-[#e8c9b0] bg-[#fdf3ea]' : 'border-stone-200 bg-white'}`}>
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 lg:px-10">{children}</div>
    </div>
  )
  const backLink = (
    <a
      href={back}
      className="ml-auto rounded-full border border-stone-300 px-3.5 py-1.5 text-[12px] font-medium text-stone-700 transition hover:border-stone-900 hover:text-stone-900"
    >
      Back to Shortlist
    </a>
  )

  if (mode === 'browse') {
    return shell(
      <>
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Browsing</span>
        <span className="text-[12px] text-stone-600">
          To add products to a project, open its Shortlist in the Portal and choose Add products.
        </span>
        <a
          href="/portal/dashboard/#shortlist"
          className="ml-auto text-[12px] font-medium text-stone-500 underline underline-offset-4 transition hover:text-stone-900"
        >
          Open Shortlist
        </a>
      </>,
    )
  }

  const status = ctx?.status || 'loading'
  if (status === 'loading') {
    return shell(<span className="text-[12px] text-stone-500" role="status">Loading project {projectNo}…</span>)
  }
  if (status === 'notfound') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="alert">This project was not found. Check the link or open it from your Shortlist.</span>
        {backLink}
      </>,
      'warn',
    )
  }
  if (status === 'unpublished') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="alert">
          Cyndi has not published a Showcase for project {projectNo} yet. There are no products to add for now.
        </span>
        {backLink}
      </>,
      'warn',
    )
  }
  if (status === 'error') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="alert">Could not load this project. Nothing was changed.</span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-full border border-[#e07a3a] px-3 py-1 text-[12px] font-medium text-[#b7410e] transition hover:bg-[#e07a3a] hover:text-white"
        >
          Retry
        </button>
        {backLink}
      </>,
      'warn',
    )
  }
  if (status === 'denied') {
    return shell(
      <span className="text-[12px] text-stone-600" role="status">
        This account cannot use project Shortlists, so the whole catalogue is shown.
      </span>,
    )
  }

  // ready
  const sheet = ctx.sheet
  const confirmed = sheet?.status === 'confirmed'
  const lines = Number(sheet?.lineCount) || 0
  return shell(
    <>
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Adding to project</span>
      <span className="text-[13px] font-semibold text-stone-900">{ctx.title || projectNo}</span>
      <span className="text-[11px] text-stone-400">{projectNo}</span>
      {sheet && !confirmed ? (
        <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-600">
          Draft · {lines} {lines === 1 ? 'line' : 'lines'}
        </span>
      ) : null}
      {confirmed ? (
        <span className="rounded-full bg-[#fdf3ea] px-2.5 py-1 text-[11px] font-medium text-[#b7410e]" role="status">
          Confirmed. Reopen the Shortlist to add products.
        </span>
      ) : null}
      {!canEdit ? (
        <span className="text-[12px] text-stone-500" role="status">View only. Your company admin adds products.</span>
      ) : null}
      {backLink}
    </>,
  )
}
