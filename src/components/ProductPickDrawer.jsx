import { useEffect, useRef, useState } from 'react'
import { MAX_NOTE } from '../data/picking.js'
/**
 * The "Add to shortlist" drawer of one product (project mode). Same size, position and style as the Shortlist drawer; never open together.
 * The Shortlist holds PRODUCTS only: sizes and quantities are chosen in the Portal when a purchase order is placed.
 *  1. edit      the product (picture, name, SKU, MOQ, lead time, colours and sizes it comes in), an optional note, one primary button:
 *               "Add to shortlist" (not on it yet) or "Save note" (on it, the note changed). "On shortlist" shows when it is on it.
 *  2. done      "Added to your Shortlist" with "Continue browsing" and "Open Shortlist".
 *  remove       "Remove from shortlist"; a line with a note asks first (the note would be lost), a plain line goes at once.
 * Read-only (a viewer or a submitted Shortlist): whether the product is on the Shortlist, its note and the reason; nothing to edit.
 * product = card product (name, sku, image, moq, leadTime); item = the project's entry (colors, sizes);
 * line = this product's line of the draft ({ lineNo, note }) or null; onAdd(note) / onSaveNote(note) / onRemove() -> Promise<{ ok, text? }>.
 */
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
const sizeLabel = (s) => (s === 'OS' ? 'One size' : s)
export default function ProductPickDrawer({ product, item, line, editable, reason, onAdd, onSaveNote, onRemove, onClose, onOpenShortlist }) {
  const boxRef = useRef(null)
  const closeRef = useRef(null)
  const closeFn = useRef(onClose)
  closeFn.current = onClose // the page re-renders now and then; focus must not jump back to the close button
  const busyRef = useRef(false)
  const onList = !!line
  const [noteText, setNoteText] = useState(null) // null = untouched: follows the draft
  const [view, setView] = useState('edit') // edit | remove | done
  const [busy, setBusy] = useState(false)
  busyRef.current = busy
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const draftNote = line?.note || ''
  const note = noteText === null ? draftNote : noteText
  const noteTooLong = note.length > MAX_NOTE
  const [selection, setSelection] = useState(null)
  const palette = item?.colors || []
  const original = line?.colorIds || []
  const chosen = selection ?? original.filter(id => palette.some(c => c.id === id))
  const missingColor = palette.length > 0 && !chosen.length
  const noteChanged = note.trim() !== draftNote.trim() || JSON.stringify(chosen) !== JSON.stringify(original)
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
  const run = async (fn, doneText) => {
    setBusy(true); setError('')
    const r = await fn()
    setBusy(false)
    if (r.ok) { setDone(doneText); setView('done'); setNoteText(null) }
    else { setError(r.text || 'Could not save.'); setView('edit') }
  }
  const add = () => run(() => onAdd(note.trim(), chosen), 'Added to your Shortlist')
  const saveNote = () => run(() => onSaveNote(note.trim(), chosen), 'Changes saved')
  const remove = () => run(() => onRemove(), `${product.name} removed from your Shortlist`)
  const askRemove = () => { setError(''); if (draftNote.trim()) setView('remove'); else remove() }
  const secondary = 'sc-secondary rounded-full border border-stone-300 px-4 py-2 text-[12px] font-medium text-stone-700 transition hover:border-stone-900 disabled:cursor-not-allowed disabled:opacity-50'
  const primary = 'sc-primary rounded-full bg-[#e07a3a] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#b7410e] disabled:cursor-not-allowed disabled:opacity-50'
  const meta = [product.sku, product.moq ? `MOQ ${product.moq} pcs` : '', product.leadTime ? `${product.leadTime} days` : ''].filter(Boolean)
  const colours = (Array.isArray(item?.colors) ? item.colors : []).map((c) => c?.name).filter(Boolean)
  const sizes = (Array.isArray(item?.sizes) ? item.sizes : []).map(sizeLabel)
  return (
    <div className="sc-drawer-overlay fixed inset-0 z-[105] bg-black/40" onClick={() => { if (!busy) onClose() }}>
      <aside ref={boxRef} role="dialog" aria-modal="true" aria-label={`Add ${product.name} to the Shortlist`} className="sc-drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3 border-b border-stone-200 px-5 py-4">
          <Thumb src={product.image} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-snug text-stone-900">{product.name}</h2>
            <p className="text-[12px] text-stone-500">{meta.join(' · ')}</p>
            {onList && <p className="sc-onlist mt-1 inline-block rounded-full bg-[#ecfdf3] px-2 py-0.5 text-[11px] font-medium text-[#15803d]">On shortlist</p>}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded-full px-2 text-[20px] leading-none text-stone-500 hover:text-stone-900">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && <p className="sc-error mb-3 rounded-lg bg-[#fef3f2] px-3 py-2 text-[12px] text-[#b42318]" role="alert">{error}</p>}
          {(colours.length > 0 || sizes.length > 0) && !editable && view !== 'done' && (
            <dl className="sc-variants mb-3 space-y-1 text-[12px] text-stone-600">
              {colours.length > 0 && <div><dt className="inline font-semibold text-stone-700">Colours: </dt><dd className="inline">{colours.join(', ')}</dd></div>}
              {sizes.length > 0 && <div><dt className="inline font-semibold text-stone-700">Sizes: </dt><dd className="inline">{sizes.join(', ')}</dd></div>}
            </dl>
          )}
          {!editable ? (
            <>
              {reason && <p className="sc-reason mb-3 rounded-lg bg-[#fdf3ea] px-3 py-2 text-[12px] text-[#b7410e]" role="status">{reason}</p>}
              <p className="py-2 text-[13px] text-stone-700">{onList ? 'This product is on the Shortlist.' : 'This product is not on the Shortlist.'}</p>
              {!!line?.colorNames?.length && <p className="sc-later">Selected: {line.colorNames.join(', ')}</p>}
              {onList && draftNote && <p className="sc-review-note text-[12px] text-stone-600"><b className="font-semibold text-stone-700">Note:</b> {draftNote}</p>}
            </>
          ) : view === 'edit' ? (
            <>
              {palette.length > 0 && <fieldset className="sc-col">
                <legend>Color *</legend>
                <p>Select one or more colors.</p>
                <div className="sc-options">{palette.map(({id, name, hex}) => {
                  const selected = chosen.includes(id)
                  return <button key={id} type="button" disabled={busy} aria-pressed={selected}
                    onClick={() => setSelection(selected ? chosen.filter(x => x !== id) : [...chosen, id])}>
                    <span style={{ backgroundColor: hex }} />{name || id}
                  </button>
                })}</div>
              </fieldset>}
              <p className="sc-later">Choose sizes and quantities when you place your order.</p>
              <label className="block text-[12px] text-stone-600">
                Note (optional)
                <textarea value={note} onChange={(e) => setNoteText(e.target.value)} rows={3} maxLength={MAX_NOTE + 50} disabled={busy} placeholder="For example: logo on the left chest"
                  className="sc-note mt-1 w-full rounded-md border border-stone-300 bg-white px-2.5 py-2 text-[12px] text-stone-900" />
              </label>
              {noteTooLong && <p className="mt-1 text-[11px] text-[#b42318]" role="alert">A note can have at most {MAX_NOTE} characters.</p>}
            </>
          ) : view === 'remove' ? (
            <>
              <h3 className="text-[14px] font-semibold text-stone-900">Remove from shortlist?</h3>
              <p className="mt-2 text-[13px] text-stone-600">This removes {product.name} and its note from your Shortlist.</p>
            </>
          ) : (
            <div className="sc-done py-8 text-center">
              <p className="text-[15px] font-semibold text-[#15803d]" role="status">✓ {done}</p>
            </div>
          )}
        </div>
        <div className="border-t border-stone-200 px-5 py-4">
          {!editable ? (
            <button type="button" onClick={onClose} className={`${secondary} w-full`}>Close</button>
          ) : view === 'edit' ? (
            <>
              {onList && (
                <div className="mb-3 flex justify-end">
                  <button type="button" className="sc-linkbtn text-[12px] font-medium text-stone-500 underline underline-offset-2 hover:text-stone-900" disabled={busy} onClick={askRemove}>Remove from shortlist</button>
                </div>
              )}
              {onList ? (
                <button type="button" className={`${primary} w-full`} disabled={busy || missingColor || noteTooLong || !noteChanged} onClick={saveNote}>
                  {busy ? 'Saving…' : noteChanged ? 'Save changes' : 'On shortlist'}
                </button>
              ) : (
                <button type="button" className={`${primary} w-full`} disabled={busy || missingColor || noteTooLong} onClick={add}>{busy ? 'Adding…' : 'Add to shortlist'}</button>
              )}
            </>
          ) : view === 'remove' ? (
            <div className="flex items-center gap-2">
              <button type="button" className={secondary} disabled={busy} onClick={() => setView('edit')}>Back</button>
              <button type="button" className="sc-danger flex-1 rounded-full bg-[#b7410e] px-4 py-2.5 text-center text-[13px] font-medium text-white transition hover:bg-[#8f330b] disabled:opacity-50" disabled={busy} onClick={remove}>{busy ? 'Removing…' : 'Remove'}</button>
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
