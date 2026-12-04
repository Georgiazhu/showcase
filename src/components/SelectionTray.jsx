import { useEffect, useRef } from 'react'
import { CONFIRMED_TEXT, backToShortlistUrl } from '../data/selection.js'
/**
 * Right-hand drawer with the products selected for the current project: thumbnail + name, each removable.
 * The footer sends the client to the Shortlist, where colour, size and quantity are set and the selection is confirmed.
 */
export default function SelectionTray({ projectNo, title, products, confirmed, busyIds, onRemove, onClose }) {
  const closeRef = useRef(null)
  const boxRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll('button:not([disabled]), a[href]')]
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
  return (
    <div className="fixed inset-0 z-[105] bg-black/40" onClick={onClose}>
      <aside
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label="Selected products"
        className="absolute right-0 top-0 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-stone-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-stone-900">{products.length} selected</h2>
            <p className="truncate text-[12px] text-stone-500">{projectNo} {title}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="rounded-full px-2 text-[20px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {confirmed && <p className="mb-3 rounded-lg bg-[#fdf3ea] px-3 py-2 text-[12px] text-[#b7410e]" role="status">{CONFIRMED_TEXT}</p>}
          {!products.length ? (
            <p className="py-6 text-center text-[13px] text-stone-500">Nothing selected yet</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {products.map((p) => (
                <li key={p.productId} className="flex items-center gap-3 py-3">
                  {p.image ? (
                    <img src={p.image} alt="" loading="lazy" className="h-14 w-14 shrink-0 rounded-lg bg-[#f2efe9] object-cover" />
                  ) : (
                    <span className="h-14 w-14 shrink-0 rounded-lg bg-[#f2efe9]" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug text-stone-900">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemove(p)}
                    disabled={confirmed || busyIds?.has(p.productId)}
                    title={confirmed ? CONFIRMED_TEXT : `Remove ${p.name}`}
                    aria-label={`Remove ${p.name}`}
                    className="shrink-0 rounded-full border border-stone-300 px-3 py-1 text-[11px] font-medium text-stone-600 transition hover:border-[#b7410e] hover:text-[#b7410e] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t border-stone-200 px-5 py-4">
          <a href={backToShortlistUrl(projectNo)} className="block rounded-full bg-[#e07a3a] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#b7410e]">
            Go to Shortlist to set quantities and confirm
          </a>
        </div>
      </aside>
    </div>
  )
}
