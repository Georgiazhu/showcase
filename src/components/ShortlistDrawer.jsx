import { useEffect, useRef, useState } from 'react'
import { backToShortlistUrl } from '../data/selection.js'
import { formatMoney } from '../data/currency.js'
/**
 * "Shortlist · PRJ-..": in project mode this is the Showcase's cart. It lists the lines of the project's DRAFT selection sheet
 * (product, colour, size, quantity, note), lets an editor change a quantity or remove a line, and shows the totals. "Review & submit"
 * leaves the page for the Portal's Shortlist step (top window, also from inside the Portal's frame). No checkout, shipping or payment.
 * Read-only (viewers, a submitted sheet): the same list without controls and with the reason.
 * sheet = { status, revision, lines[{ lineNo, productId, name, image, colorName, size, qty, note, notOffered?, unitPrice? }], priceSubtotal? }
 */
function QtyField({ value, disabled, label, onCommit }) {
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const commit = (raw) => {
    const n = Number(raw)
    if (raw === '' || !Number.isInteger(n) || n < 1 || n > 100000) {
      setText(String(value))
      return
    }
    if (n !== value) onCommit(n)
  }
  const btn = 'flex h-7 w-7 items-center justify-center rounded-full border border-stone-300 text-[15px] leading-none text-stone-700 transition hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className={btn} disabled={disabled || value <= 1} aria-label={`Decrease quantity of ${label}`} onClick={() => onCommit(value - 1)}>−</button>
      <input
        type="number"
        min="1"
        max="100000"
        step="1"
        inputMode="numeric"
        value={text}
        disabled={disabled}
        aria-label={`Quantity of ${label}`}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
        className="w-14 rounded-md border border-stone-300 bg-white px-1.5 py-1 text-center text-[12px] text-stone-900 disabled:bg-stone-50 disabled:text-stone-500"
      />
      <button type="button" className={btn} disabled={disabled || value >= 100000} aria-label={`Increase quantity of ${label}`} onClick={() => onCommit(value + 1)}>+</button>
    </span>
  )
}
export function sheetTotals(sheet, showPrice) {
  const lines = Array.isArray(sheet?.lines) ? sheet.lines : []
  const products = new Set(lines.map((l) => l.productId))
  const pcs = lines.reduce((n, l) => n + (Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0), 0)
  let est = null
  if (showPrice) {
    const priced = lines.filter((l) => Number.isFinite(Number(l.unitPrice)))
    if (priced.length) est = priced.reduce((n, l) => n + Number(l.unitPrice) * Number(l.qty), 0)
    else if (Number.isFinite(Number(sheet?.priceSubtotal))) est = Number(sheet.priceSubtotal)
  }
  return { products: products.size, pcs, est }
}
export default function ShortlistDrawer({ projectNo, title, sheet, editable, canSubmit, reason, showPrice, busy, onQty, onRemove, onClose }) {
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
  const t = sheetTotals(sheet, showPrice)
  const variant = (l) => [l.colorName, l.size].filter(Boolean).join(' · ')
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
                const label = `${name}${variant(l) ? ' ' + variant(l) : ''}`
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
                      {variant(l) ? <p className="text-[12px] text-stone-500">{variant(l)}</p> : null}
                      {off ? <p className="text-[11px] font-medium text-[#b7410e]">No longer offered. Remove it before submitting.</p> : null}
                      {l.note ? <p className="mt-0.5 text-[11px] italic text-stone-500">{l.note}</p> : null}
                      <div className="mt-2 flex items-center gap-3">
                        {editable ? (
                          <QtyField value={Number(l.qty) || 1} disabled={!!busy?.has('L' + l.lineNo)} label={label} onCommit={(n) => onQty(l, n)} />
                        ) : (
                          <span className="text-[12px] text-stone-700">{l.qty} pcs</span>
                        )}
                        {editable && (
                          <button
                            type="button"
                            onClick={() => onRemove(l)}
                            disabled={!!busy?.has('L' + l.lineNo)}
                            aria-label={`Remove ${label}`}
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
            {t.products} {t.products === 1 ? 'product' : 'products'} · {t.pcs} pcs{t.est !== null ? ` · est. ${formatMoney(t.est)}` : ''}
          </p>
          <a href={backToShortlistUrl(projectNo)}className="sc-primary block rounded-full bg-[#e07a3a] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#b7410e]">
            Review &amp; submit
          </a>
          {editable && !canSubmit && <p className="mt-2 text-center text-[11px] text-stone-500">Only your company admin submits the Shortlist to Cyndi.</p>}
        </div>
      </aside>
    </div>
  )
}
