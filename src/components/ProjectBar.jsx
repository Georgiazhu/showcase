import { useEffect, useRef, useState } from 'react'
import { CHOOSE_PROJECT_TEXT } from '../data/picking.js'
import { CONFIRMED_TEXT, backToProjectUrl, backToShortlistUrl } from '../data/selection.js'
/**
 * The "current project" bar at the top of the Showcase.
 *  - editor (selection.edit): "Adding to: <PRJ no> <title> ▾ · <N> selected · Go to Shortlist". The ▾ menu lists the company's
 *    projects that can still be picked for. Without a project: "Choose a project to start picking".
 *  - other roles: a slim read-only line, only when a project filter (?project=) is in use. No add wording.
 * Every value is rendered as React text (escaped); links are built from a validated project number.
 */
export default function ProjectBar({
  editor, embed = false, ctx, projectNo, pickable, notice, onChoose, onMenuOpen, onRetry, canViewShortlist,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const rootRef = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [menuOpen])

  const shell = (children, tone = 'plain') => (
    <div className={`border-b ${tone === 'warn' ? 'border-[#e8c9b0] bg-[#fdf3ea]' : 'border-stone-200 bg-white'}`} data-project-bar>
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2.5 lg:px-10">{children}</div>
    </div>
  )
  const shortlistHref = projectNo ? backToShortlistUrl(projectNo) : '/portal/dashboard/'
  // On its own page (not embedded) a project page has a clear way back to the project in the Portal.
  const backLink = projectNo && !embed ? (
    <a href={backToProjectUrl(projectNo)} className="rounded-full border border-stone-300 px-3 py-1 text-[12px] font-medium text-stone-700 transition hover:border-stone-900 hover:text-stone-900">
      ← Back to {projectNo}
    </a>
  ) : null
  const shortlistLink = embed ? null : (
    <a
      href={shortlistHref}
      target="_top"
      className="ml-auto rounded-full border border-stone-300 px-3.5 py-1.5 text-[12px] font-medium text-stone-700 transition hover:border-stone-900 hover:text-stone-900"
    >
      Go to Shortlist
    </a>
  )
  const status = ctx?.status || (projectNo ? 'loading' : '')

  if (!editor) {
    if (!projectNo && status === 'notfound') return shell(<span className="text-[12px] font-medium text-[#b7410e]" role="alert">This project was not found.</span>, 'warn')
    if (!projectNo) return null
    if (status !== 'ready') {
      if (status === 'notfound') return shell(<span className="text-[12px] font-medium text-[#b7410e]" role="alert">This project was not found.</span>, 'warn')
      if (status === 'unpublished') return shell(<span className="text-[12px] text-stone-600" role="status">The Showcase for project {projectNo} is not published yet.</span>)
      return null
    }
    return shell(
      <>
        {backLink}
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Project</span>
        <span className="text-[13px] font-semibold text-stone-900">{ctx.title || projectNo}</span>
        <span className="text-[11px] text-stone-400">{projectNo}</span>
        {canViewShortlist ? shortlistLink : null}
      </>,
    )
  }

  const confirmed = ctx?.sheet?.status === 'confirmed'
  const menu = embed ? null : (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        aria-label="Choose project"
        onClick={() => {
          const next = !menuOpen
          setMenuOpen(next)
          if (next) onMenuOpen?.()
        }}
        className="inline-flex items-center rounded-full border border-stone-300 px-2.5 py-1 text-[12px] text-stone-700 transition hover:border-stone-900"
      >
        ▾
      </button>
      {menuOpen && (
        <ul role="menu" aria-label="Projects you can add to" className="absolute left-0 top-full z-[60] mt-2 max-h-72 w-72 overflow-y-auto rounded-xl border border-stone-200 bg-white py-1 shadow-xl">
          {pickable === null && <li className="px-3 py-2 text-[12px] text-stone-500">Loading…</li>}
          {pickable !== null && !pickable.length && (
            <li className="px-3 py-2 text-[12px] text-stone-500">No project is open for picking. Cyndi publishes a list for each project; a confirmed selection can be reopened in Shortlist.</li>
          )}
          {(pickable || []).map((p) => (
            <li key={p.projectNo} role="none">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={p.projectNo === projectNo}
                onClick={() => {
                  setMenuOpen(false)
                  onChoose?.(p.projectNo)
                }}
                className={`flex w-full items-baseline gap-2 px-3 py-2 text-left text-[12px] transition hover:bg-stone-50 ${p.projectNo === projectNo ? 'bg-stone-50 font-semibold' : ''}`}
              >
                <span className="min-w-0 flex-1 truncate text-stone-900">{p.title || p.projectNo}</span>
                <span className="shrink-0 text-[11px] text-stone-400">{p.projectNo}</span>
                <span className="shrink-0 text-[11px] text-stone-500">{p.selectedCount} selected</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
  const noticeEl = notice ? <span className="w-full text-[11px] text-stone-500" role="status">{notice}</span> : null

  if (!projectNo) {
    return shell(
      <>
        <span className="text-[13px] font-semibold text-stone-900">{CHOOSE_PROJECT_TEXT}</span>
        {menu}
        {shortlistLink}
        {noticeEl}
      </>,
    )
  }
  if (status === 'loading') return shell(<span className="text-[12px] text-stone-500" role="status">Loading project {projectNo}…</span>)
  if (status === 'notfound' || status === 'error' || status === 'denied') {
    return shell(
      <>
        <span className="text-[12px] font-medium text-[#b7410e]" role="alert">
          {status === 'notfound' ? 'This project was not found. Choose another project.' : status === 'denied' ? 'This account cannot pick products for a project.' : 'Could not load this project. Nothing was changed.'}
        </span>
        {menu}
        {status === 'error' ? (
          <button type="button" onClick={onRetry} className="rounded-full border border-[#e07a3a] px-3 py-1 text-[12px] font-medium text-[#b7410e] transition hover:bg-[#e07a3a] hover:text-white">
            Retry
          </button>
        ) : null}
        {shortlistLink}
      </>,
      'warn',
    )
  }
  if (status === 'unpublished') {
    return shell(
      <>
        <span className="text-[13px] font-semibold text-stone-900">{projectNo}</span>
        {menu}
        <span className="text-[12px] font-medium text-[#b7410e]" role="status">
          Cyndi is preparing the list for {projectNo}. You can pick as soon as it is published.
        </span>
        {shortlistLink}
      </>,
      'warn',
    )
  }
  return shell(
    <>
      {backLink}
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-stone-500">Adding to:</span>
      <span className="text-[13px] font-semibold text-stone-900">
        <span className="text-stone-500">{projectNo}</span> {ctx.title || projectNo}
      </span>
      {menu}
      {confirmed ? (
        <span className="rounded-full bg-[#fdf3ea] px-2.5 py-1 text-[11px] font-medium text-[#b7410e]" role="status">{CONFIRMED_TEXT}</span>
      ) : null}
      {shortlistLink}
      {noticeEl}
    </>,
  )
}
