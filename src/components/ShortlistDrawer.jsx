import { useEffect, useRef } from 'react'
import { backToShortlistUrl } from '../data/selection.js'
/**
 * "Shortlist · PRJ-..": in project mode this is the Showcase's cart. It lists the PRODUCTS of the project's DRAFT selection sheet
 * (picture, name, note), lets an editor remove one, and shows how many products it holds. No quantities, sizes or prices:
 * those are chosen in the Portal when a purchase order is placed. "Review & submit" leaves the page for the Portal's Shortlist step
 * (top window, also from inside the Portal's frame). No checkout, shipping or payment.
 * Read-only (viewers, a submitted sheet): the same list without controls and with the reason.
 * sheet = { status, revision, lines[{ lineNo, productId, name, image, note, notOffered? }] }
 */
export function sheetTotals(sheet) {
  const lines = Array.isArray(sheet?.lines) ? sheet.lines : []
  return { products: new Set(lines.map((l) => l.productId)).size }
}
export default function ShortlistDrawer({ projectNo, title, sheet, editable, canSubmit, reason, busy, onRemove, onClose }) {
  const closeRef = useRef(null)
  const boxRef = useRef(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose // the page re-renders now and then; focus must not jump back to the close button
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeFn.current()
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled])')]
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
  }, [])
  const lines = Array.isArray(sheet?.lines) ? sheet.lines : []
  const t = sheetTotals(sheet)
  return (
    <div className="sc-drawer-overlay fixed inset-0 z-[105] bg-black/40" onClick={onClose}>
      <aside
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Shortlist ${projectNo}`}
        className="sc-drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 border-b border-stone-200 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-stone-900">Shortlist · {projectNo}</h2>
            <p className="truncate text-[12px] text-stone-500">{title}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="rounded-full px-2 text-[20px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {reason && <p className="sc-reason mb-3 rounded-lg bg-[#fdf3ea] px-3 py-2 text-[12px] text-[#b7410e]" role="status">{reason}</p>}
          {!lines.length ? (
            <p className="py-8 text-center text-[13px] text-stone-500">Nothing on the Shortlist yet. Use “Add to shortlist” on a product.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {lines.map((l) => {
                const name = String(l.name || l.sku || 'Product')
                const off = l.notOffered === true
                return (
                  <li key={l.lineNo} className="flex items-start gap-3 py-3" data-line={l.lineNo}>
                    {l.image ? (
                      <img src={l.image} alt="" loading="lazy" className="sc-thumb h-14 w-14 shrink-0 rounded-lg bg-[#f2efe9] object-cover" />
                    ) : (
                      <span className="sc-thumb h-14 w-14 shrink-0 rounded-lg bg-[#f2efe9]" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium leading-snug text-stone-900">{name}</p>
                      {off ? <p className="text-[11px] font-medium text-[#b7410e]">No longer offered. Remove it before submitting.</p> : null}
                      {!!l.colorNames?.length && <p className="sc-later">{l.colorNames.join(', ')}</p>}
                      {l.note ? <p className="mt-0.5 text-[11px] italic text-stone-500">{l.note}</p> : null}
                      <div className="mt-2 flex items-center gap-3">
                        {editable && (
                          <button
                            type="button"
                            onClick={() => onRemove(l)}
                            disabled={!!busy?.has('L' + l.lineNo)}
                            aria-label={`Remove ${name}`}
                            className="ml-auto rounded-full border border-stone-300 px-3 py-1 text-[11px] font-medium text-stone-600 transition hover:border-stone-900 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <div className="border-t border-stone-200 px-5 py-4">
          <p className="sc-totals mb-3 text-[13px] font-semibold text-stone-900" role="status">
            {t.products} {t.products === 1 ? 'product' : 'products'}
          </p>
          <a href={backToShortlistUrl(projectNo)} className="sc-primary block rounded-full bg-[#e07a3a] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#b7410e]">
            Review &amp; submit
          </a>
          {editable && !canSubmit && <p className="mt-2 text-center text-[11px] text-stone-500">Only your company admin submits the Shortlist to Cyndi.</p>}
        </div>
      </aside>
    </div>
  )
}
