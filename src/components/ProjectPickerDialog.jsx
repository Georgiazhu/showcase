import { useEffect, useRef, useState } from 'react'
import { NOT_IN_ANY_LIST_TEXT, fetchPickable } from '../data/picking.js'
/**
 * Opened by "Add to shortlist" while no project is chosen. Lists only the draft projects whose list holds this product
 * (the server filters; GET /api/client/picking?productId=). Choosing one adds the product and switches the Showcase to it.
 * `onChoose(project)` resolves when done, or rejects with { text }.
 */
export default function ProjectPickerDialog({ product, onClose, onChoose, onAuthLost }) {
  const [state, setState] = useState({ status: 'loading', projects: [] })
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const closeRef = useRef(null)
  const boxRef = useRef(null)
  useEffect(() => {
    let alive = true
    fetchPickable(product.id)
      .then((r) => alive && setState({ status: 'ready', projects: r.projects }))
      .catch((e) => {
        if (!alive) return
        if (e?.authRequired) onAuthLost?.()
        setState({ status: 'error', projects: [] })
      })
    return () => {
      alive = false
    }
  }, [product.id, onAuthLost])
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll('button:not([disabled])')]
        if (!f.length) return
        const first = f[0]
        const last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey)
    closeRef.current?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  const choose = async (p) => {
    setBusy(p.projectNo)
    setError('')
    try {
      await onChoose(p)
    } catch (e) {
      setError(e?.text || 'Could not add this product.')
      setBusy('')
    }
  }
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Choose a project for ${product.name}`}>
      <div ref={boxRef} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-stone-900">Add to which project?</h2>
            <p className="mt-0.5 truncate text-[12px] text-stone-500">{product.name}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="rounded-full px-2 text-[18px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        <div className="mt-4">
          {state.status === 'loading' && <p className="text-[13px] text-stone-500" role="status">Loading your projects…</p>}
          {state.status === 'error' && <p className="text-[13px] text-[#b7410e]" role="alert">Could not load your projects. Nothing was added.</p>}
          {state.status === 'ready' && !state.projects.length && <p className="text-[13px] text-stone-600" role="status">{NOT_IN_ANY_LIST_TEXT}</p>}
          {state.status === 'ready' && state.projects.length > 0 && (
            <ul className="space-y-2">
              {state.projects.map((p) => (
                <li key={p.projectNo}>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => choose(p)}
                    className="flex w-full items-baseline gap-2 rounded-xl border border-stone-200 px-3 py-2.5 text-left text-[13px] transition hover:border-stone-900 disabled:cursor-wait disabled:opacity-60"
                  >
                    <span className="min-w-0 flex-1 truncate font-medium text-stone-900">{p.title || p.projectNo}</span>
                    <span className="shrink-0 text-[11px] text-stone-400">{p.projectNo}</span>
                    {busy === p.projectNo && <span className="shrink-0 text-[11px] text-stone-500">Adding…</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-3 text-[12px] text-[#b7410e]" role="alert">{error}</p>}
        </div>
      </div>
    </div>
  )
}
