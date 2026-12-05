import { useEffect, useMemo, useRef, useState } from 'react'
import { currencySymbol, formatAmount, formatMoney } from '../data/currency.js'
import { MAX_NOTE, MAX_QTY, buildGrid, diffLines, keyOf, sizeLabel } from '../data/pickgrid.js'
/**
 * The "Add to shortlist" drawer of one product (project mode). Same size, position and style as the Shortlist drawer; never open together.
 *  1. edit      colour x size grid of quantities (a single field without colours and sizes), prefilled from the draft lines, an optional note,
 *               the live total (est. amount only with price.view), a warning under the totals when below the minimum order (never a block).
 *  2. live list  below the inputs, "Confirm what will be added / changed" (and the note) updates as the person types (debounced 200 ms); hidden when nothing
 *               would change (the button is then disabled: "Enter a quantity to add" / "No changes"). One primary button: "Confirm and add to shortlist" / "Confirm changes".
 *  3. done      "Added to your Shortlist · N pcs" with "Continue browsing" and "Open Shortlist".
 *  remove       asks first, then takes every line of this product off ("Remove from shortlist", when editing).
 * Read-only (a viewer or a submitted Shortlist): the lines of this product and the reason, nothing to edit.
 * Nothing is sent before "Confirm": onApply(ops) sends the difference with the draft revision (the server decides everything).
 * product = card product (name, sku, image, moq, leadTime, pricing); item = the project's entry (colors with ids, sizes);
 * lines = this product's lines of the draft ({ lineNo, colorId, colorName, size, qty, note });
 * onApply(ops) / onRemoveAll() -> Promise<{ ok, text?, pcs? }>.
 */
function tiersOf(pricing) {
  return (Array.isArray(pricing) ? pricing : []).filter((t) => Number.isFinite(Number(t?.quantity)) && Number.isFinite(Number(t?.price))).sort((a, b) => a.quantity - b.quantity)
}
function tierPrice(pricing, qty) {
  const tiers = (Array.isArray(pricing) ? pricing : []).filter((t) => Number.isFinite(Number(t?.quantity)) && Number.isFinite(Number(t?.price))).sort((a, b) => a.quantity - b.quantity)
  if (!tiers.length) return null
  let p = Number(tiers[0].price)
  for (const t of tiers) if (qty >= Number(t.quantity)) p = Number(t.price)
  return p
}
/** The header picture; a missing or broken image shows the neutral line-icon tile, never a broken-image icon. */
function Thumb({ src }) {
  const [failed, setFailed] = useState(false)
  if (!src || failed) {
    return (
      <span className="sc-thumb sc-noimg flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#f2efe9] text-stone-400" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
      </span>
    )
  }
  return <img src={src} alt="" onError={() => setFailed(true)} className="sc-thumb h-14 w-14 shrink-0 rounded-lg bg-[#f2efe9] object-cover" />
}
export default function ProductPickDrawer({ product, item, lines, editable, reason, showPrice, onApply, onRemoveAll, onClose, onOpenShortlist }) {
  const boxRef = useRef(null)
  const closeRef = useRef(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose // the page re-renders now and then; focus must not jump back to the close button
  const busyRef = useRef(false)
  const grid = useMemo(() => buildGrid(item, lines), [item, lines])
  const [touched, setTouched] = useState({}) // key -> text the person typed; untouched cells follow the draft
  const [noteText, setNoteText] = useState(null) // null = untouched: follows the draft
  const [view, setView] = useState('edit') // edit | remove | done
  const [settled, setSettled] = useState('') // the input signature the live list was last computed for
  const [busy, setBusy] = useState(false)
  busyRef.current = busy
  const [error, setError] = useState('')
  const [done, setDone] = useState(null) // { text }
  const oldBy = useMemo(() => new Map((lines || []).map((l) => [keyOf(l.colorId, l.size), l])), [lines])
  const valueOf = (key) => (key in touched ? touched[key] : oldBy.get(key) ? String(oldBy.get(key).qty) : '')
  const values = {}
  for (const r of grid.rows) for (const s of grid.cols) values[keyOf(r.id, s)] = valueOf(keyOf(r.id, s))
  for (const l of grid.extra) values[keyOf(l.colorId, l.size)] = valueOf(keyOf(l.colorId, l.size))
  const draftNote = (lines || []).map((l) => l.note || '').find((n) => n) || ''
  const note = noteText === null ? draftNote : noteText
  const diff = diffLines({ productId: product.id, grid, lines, values, note, noteTouched: noteText !== null })
  const hadLines = (lines || []).length > 0
  const pcsNow = (lines || []).reduce((n, l) => n + (Number(l.qty) || 0), 0)
  const unit = showPrice ? tierPrice(product.pricing, diff.total) : null
  const tiers = showPrice ? tiersOf(product.pricing) : []
  const activeTier = tiers.reduce((a, t, i) => (diff.total >= Number(t.quantity) ? i : a), -1)
  const symbol = currencySymbol(product.currency)
  const noteTooLong = note.length > MAX_NOTE
  const canReview = editable && diff.ops.length > 0 && !diff.invalid && !noteTooLong && diff.ops.length <= 50
  const sig = JSON.stringify([touched, noteText])
  useEffect(() => { const t = setTimeout(() => setSettled(sig), 200); return () => clearTimeout(t) }, [sig])
  const live = settled === sig // false while the person is still typing: the list and the button wait for the last keystroke
  const showList = canReview && live
  const tierMins = tiersOf(product.pricing).map((t) => Number(t.quantity)).filter((n) => n > 0)
  const minOrder = Math.max(Number(product.moq) || 0, tierMins.length ? Math.min(...tierMins) : 0)
  const belowMin = minOrder > 0 && diff.total > 0 && diff.total < minOrder
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busyRef.current) closeFn.current()
      if (e.key === 'Tab' && boxRef.current) {
        const f = [...boxRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled])')]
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
  const confirm = async () => {
    setBusy(true); setError('')
    const r = await onApply(diff.ops)
    setBusy(false)
    if (r.ok) { setDone({ text: `${hadLines ? 'Shortlist updated' : 'Added to your Shortlist'} · ${r.pcs} ${r.pcs === 1 ? 'pc' : 'pcs'}` }); setView('done') }
    else { setError(r.text || 'Could not save.'); setView('edit') }
  }
  const removeAll = async () => {
    setBusy(true); setError('')
    const r = await onRemoveAll()
    setBusy(false)
    if (r.ok) { setDone({ text: `${product.name} removed from your Shortlist` }); setView('done') }
    else { setError(r.text || 'Could not remove.'); setView('edit') }
  }
  const secondary = 'sc-secondary rounded-full border border-stone-300 px-4 py-2 text-[12px] font-medium text-stone-700 transition hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-50'
  const primary = 'sc-primary rounded-full bg-[#e07a3a] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#b7410e] disabled:cursor-not-allowed disabled:opacity-50'
  const qtyInput = (key, label, extraCls = '') => (
    <input
      type="number" min="0" max={MAX_QTY} step="1" inputMode="numeric" placeholder="0"
      value={values[key]} disabled={!editable || busy} aria-label={label} aria-invalid={diff.errors[key] ? 'true' : undefined}
      onChange={(e) => setTouched((t) => ({ ...t, [key]: e.target.value }))}
      className={`sc-qty h-9 w-14 rounded-md border bg-white px-1 text-center text-[12px] text-stone-900 disabled:bg-stone-50 disabled:text-stone-500 ${diff.errors[key] ? 'border-[#b42318]' : 'border-stone-300'} ${extraCls}`}
    />
  )
  const meta = [product.sku, product.moq ? `MOQ ${product.moq} pcs` : '', product.leadTime ? `${product.leadTime} days` : ''].filter(Boolean)
  return (
    <div className="sc-drawer-overlay fixed inset-0 z-[105] bg-black/40" onClick={() => { if (!busy) onClose() }}>
      <aside ref={boxRef} role="dialog" aria-modal="true" aria-label={`Add ${product.name} to the Shortlist`} className="sc-drawer sc-wide absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 border-b border-stone-200 px-5 py-4">
          <Thumb src={product.image} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-snug text-stone-900">{product.name}</h2>
            <p className="text-[12px] text-stone-500">{meta.join(' · ')}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full px-2 text-[20px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && <p className="sc-error mb-3 rounded-lg bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]" role="alert">{error}</p>}
          {!editable ? (
            <>
              {reason && <p className="sc-reason mb-3 rounded-lg bg-[#fdf3ea] px-3 py-2 text-[12px] text-[#b7410e]" role="status">{reason}</p>}
              {hadLines ? (
                <ul className="divide-y divide-stone-100">
                  {lines.map((l) => (
                    <li key={l.lineNo} className="flex items-baseline justify-between gap-3 py-2 text-[13px]">
                      <span className="text-stone-800">{[l.colorName, sizeLabel(l.size)].filter(Boolean).join(' · ') || 'Quantity'}</span>
                      <b>{l.qty} pcs</b>
                    </li>
                  ))}
                </ul>
              ) : <p className="py-6 text-center text-[13px] text-stone-500">This product is not on the Shortlist.</p>}
            </>
          ) : view === 'edit' ? (
            <>
              {tiers.length > 0 && (
                <div className="sc-tiers mb-3 rounded-xl border border-stone-200 px-3 py-2" aria-label="Quantity prices">
                  <p className="text-[11px] font-semibold text-stone-500">Quantity prices</p>
                  <ul className="mt-1 flex flex-wrap gap-1.5">
                    {tiers.map((t, i) => (
                      <li key={t.quantity} aria-current={i === activeTier ? 'true' : undefined} className={`sc-tier rounded-full border px-2.5 py-1 text-[12px] ${i === activeTier ? 'sc-tier-on border-stone-900 bg-stone-900 font-semibold text-white' : 'border-stone-200 text-stone-600'}`}>
                        {t.quantity}+ pcs · {symbol}{formatAmount(t.price)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="mb-3 text-[12px] text-stone-500">{hadLines ? 'Change the quantities you want.' : 'Enter a quantity for each colour and size you want.'}</p>
              {!grid.hasColors && !grid.hasSizes && grid.extra.length === 0 ? (
                <label className="flex items-center justify-between gap-3 text-[13px] text-stone-700">Quantity {qtyInput(keyOf('', ''), `Quantity of ${product.name}`)}</label>
              ) : (
                <div className="sc-gridwrap overflow-x-auto rounded-xl border border-stone-200">
                  <table className="sc-matrix border-collapse text-[12px]">
                    <thead>
                      <tr>
                        <th scope="col" className="sc-colh bg-stone-50 px-3 py-2 text-left text-[11px] font-semibold text-stone-500">{grid.hasColors ? 'Colour' : ''}</th>
                        {grid.cols.map((s) => <th key={s || 'q'} scope="col" className="sc-sizeh bg-stone-50 px-0.5 py-2 text-center text-[11px] font-semibold text-stone-500">{sizeLabel(s) || 'Qty'}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {grid.rows.map((r) => (
                        <tr key={r.id || 'row'} className="border-t border-stone-100">
                          <th scope="row" className="sc-colname px-3 py-1 text-left font-medium text-stone-800" title={r.name}>
                            <span className="flex items-center gap-2">{r.hex ? <i className="sc-swatch inline-block h-3 w-3 shrink-0 rounded-full ring-1 ring-black/15" style={{ backgroundColor: r.hex }} /> : null}<span className="sc-colname-text truncate">{r.name}</span></span>
                          </th>
                          {grid.cols.map((s) => <td key={s || 'q'} data-size={sizeLabel(s) || 'Qty'} className="sc-cell px-0.5 py-1 text-center">{qtyInput(keyOf(r.id, s), `${[r.name, sizeLabel(s)].filter(Boolean).join(' ')} quantity`)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {grid.extra.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] font-semibold text-stone-500">Other lines on your Shortlist</p>
                  {grid.extra.map((l) => (
                    <label key={l.lineNo} className="mt-1.5 flex items-center justify-between gap-3 text-[12px] text-stone-700">
                      {[l.colorName, sizeLabel(l.size)].filter(Boolean).join(' · ') || 'Quantity'} {qtyInput(keyOf(l.colorId, l.size), `${[l.colorName, sizeLabel(l.size)].filter(Boolean).join(' ')} quantity`)}
                    </label>
                  ))}
                </div>
              )}
              <label className="mt-4 block text-[12px] text-stone-600">
                Note (optional)
                <textarea value={note} onChange={(e) => setNoteText(e.target.value)} rows={2} maxLength={MAX_NOTE + 50} disabled={busy} placeholder="For example: logo on the left chest"
                  className="sc-note mt-1 w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-[12px] text-stone-900" />
              </label>
              {noteTooLong && <p className="mt-1 text-[11px] text-[#b42318]" role="alert">A note can have at most {MAX_NOTE} characters.</p>}
              {diff.invalid && <p className="mt-2 text-[11px] text-[#b42318]" role="alert">Quantities must be whole numbers from 0 to {MAX_QTY}.</p>}
              {diff.ops.length > 50 && <p className="mt-2 text-[11px] text-[#b42318]" role="alert">Too many changes at once. Save them in smaller steps.</p>}
              {showList && (
                <div className="sc-review mt-4 rounded-xl border border-stone-200 bg-white p-3" role="region" aria-label="What will change">
                  <h3 className="text-[13px] font-semibold text-stone-900">{hadLines ? 'Confirm these changes' : 'Confirm what will be added'}</h3>
                  <ul className="sc-changes mt-2 space-y-1.5 text-[13px] text-stone-800">
                    {diff.text.map((t, i) => <li key={i} className="rounded-lg bg-stone-50 px-3 py-2">{t}</li>)}
                  </ul>
                  {note.trim() && <p className="sc-review-note mt-2 text-[12px] text-stone-600"><b className="font-semibold text-stone-700">Note:</b> {note.trim()}</p>}
                  <p className="mt-2 text-[12px] text-stone-500">
                    {diff.total} {diff.total === 1 ? 'pc' : 'pcs'} of this product on your Shortlist{unit !== null ? ` · est. ${formatMoney(unit * diff.total)}` : ''}.
                  </p>
                </div>
              )}
            </>
          ) : view === 'remove' ? (
            <>
              <h3 className="text-[14px] font-semibold text-stone-900">Remove from shortlist?</h3>
              <p className="mt-2 text-[13px] text-stone-600">
                This removes {lines.length} {lines.length === 1 ? 'line' : 'lines'} ({pcsNow} pcs) of {product.name}, with their quantities and notes, from your Shortlist.
              </p>
            </>
          ) : (
            <div className="sc-done py-8 text-center">
              <p className="text-[15px] font-semibold text-[#15803d]" role="status">✓ {done?.text}</p>
            </div>
          )}
        </div>
        <div className="border-t border-stone-200 px-5 py-4">
          {!editable ? (
            <button type="button" onClick={onClose} className={`${secondary} w-full`}>Close</button>
          ) : view === 'edit' ? (
            <>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="sc-totals text-[13px] font-semibold text-stone-900" role="status">
                  {unit !== null && diff.total > 0
                    ? `${diff.total} ${diff.total === 1 ? 'pc' : 'pcs'} × ${formatMoney(unit)} = est. ${formatMoney(unit * diff.total)}${belowMin ? ' (to be confirmed)' : ''}`
                    : `${diff.total} ${diff.total === 1 ? 'pc' : 'pcs'}`}
                </p>
                {hadLines && <button type="button" className="sc-linkbtn text-[12px] font-medium text-stone-500 underline underline-offset-2 hover:text-stone-900" disabled={busy} onClick={() => { setError(''); setView('remove') }}>Remove from shortlist</button>}
              </div>
              {belowMin && (
                <p className="sc-moq mb-3 rounded-lg bg-[#fff7e6] px-3 py-2 text-[12px] text-[#b45309]" role="status">
                  Below the minimum order of {minOrder} pcs; Cyndi will confirm the price.
                </p>
              )}
              <button type="button" className={`${primary} w-full`} disabled={!showList || busy} onClick={confirm}>
                {busy ? 'Saving…' : !canReview && !diff.invalid && !noteTooLong ? (hadLines ? 'No changes' : 'Enter a quantity to add') : hadLines ? 'Confirm changes' : 'Confirm and add to shortlist'}
              </button>
            </>
          ) : view === 'remove' ? (
            <div className="flex items-center gap-2">
              <button type="button" className={secondary} disabled={busy} onClick={() => setView('edit')}>Back</button>
              <button type="button" className="sc-danger flex-1 rounded-full bg-[#b7410e] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#8f330b] disabled:opacity-50" disabled={busy} onClick={removeAll}>{busy ? 'Removing…' : 'Remove'}</button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button type="button" className={secondary} onClick={onClose}>Continue browsing</button>
              <button type="button" className={`${primary} flex-1`} onClick={onOpenShortlist}>Open Shortlist</button>
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
