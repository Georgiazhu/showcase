import { useEffect, useRef, useState } from 'react'

const MAX_QTY = 100000

/**
 * Add to Shortlist panel (project mode only, ?project=PRJ-...).
 *
 * Same shape as AddToCartDialog: colour swatches, size pills, a quantity stepper, Cancel / confirm. The options come from
 * the project's Showcase list (GET /api/client/projects/:no/showcase), so a colour always carries the id the server needs.
 * No price and no stock here: the Shortlist holds a purchase quantity, Cyndi quotes it later.
 * `onAdd({ colorId, size, qty })` returns a promise; it rejects with { text } to show the server's refusal inside the panel.
 */
export default function AddToShortlistDialog({ product, item, projectTitle, onClose, onAdd, onSheet = 0 }) {
  const colors = Array.isArray(item?.colors) ? item.colors : []
  const sizes = Array.isArray(item?.sizes) ? item.sizes : []
  const moq = Number(product?.moq) > 0 ? Math.floor(Number(product.moq)) : 1
  const [colorIndex, setColorIndex] = useState(() => (colors.length === 1 ? 0 : null))
  const [size, setSize] = useState(() => (sizes.length === 1 ? sizes[0] : null))
  const [quantity, setQuantity] = useState(Math.min(moq, MAX_QTY))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const panelRef = useRef(null)
  const closeRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose, busy])

  // Focus trap: keep tabbing inside the panel.
  const onPanelKeyDown = (e) => {
    if (e.key !== 'Tab') return
    const focusables = panelRef.current?.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    if (!focusables?.length) return
    const first = focusables[0]
    const last = focusables[focusables.length - 1]
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const qtyValid = Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QTY
  let blockedReason = null
  if (colors.length && colorIndex == null) blockedReason = 'Choose a colour'
  else if (sizes.length && size == null) blockedReason = 'Choose a size'
  else if (!qtyValid) blockedReason = `Quantity must be a whole number from 1 to ${MAX_QTY}`

  const setQty = (v) => {
    const n = Math.floor(Number(v))
    setQuantity(Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_QTY) : 1)
  }

  const submit = async () => {
    if (blockedReason || busy) return
    setBusy(true)
    setError('')
    try {
      await onAdd({ colorId: colorIndex != null ? colors[colorIndex]?.id || '' : '', size: size || '', qty: quantity })
    } catch (e) {
      setError(e?.text || 'Could not add this product.')
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4"
      onClick={busy ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Add ${product.name} to the Shortlist`}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onPanelKeyDown}
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-stone-400">Add to shortlist</p>
            <h3 className="mt-1 text-[15px] font-bold leading-snug text-stone-900">{product.name}</h3>
            <p className="mt-0.5 text-[10px] text-stone-400">{product.sku}</p>
            {projectTitle ? <p className="mt-0.5 text-[11px] text-stone-500">for {projectTitle}</p> : null}
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40"
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {onSheet > 0 && (
          <p className="mt-3 rounded-lg bg-[#f2efe9] px-3 py-2 text-[11px] text-stone-600">
            Already on the Shortlist in {onSheet} {onSheet === 1 ? 'line' : 'lines'}. Another colour or size is added as a new line.
          </p>
        )}

        {colors.length > 0 && (
          <div className="mt-4">
            <p className="text-[12px] font-semibold text-stone-700">
              Colour
              <span className="ml-2 font-normal text-stone-500">{colorIndex != null ? colors[colorIndex]?.name : 'Select a colour'}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {colors.map((c, i) => (
                <button
                  key={`${c.id || c.name}-${i}`}
                  type="button"
                  onClick={() => setColorIndex(i)}
                  aria-label={c.name || 'Unnamed colour'}
                  aria-pressed={colorIndex === i}
                  title={c.name || ''}
                  className={`block h-7 w-7 rounded-full transition ${
                    colorIndex === i ? 'ring-2 ring-stone-900 ring-offset-2 ring-offset-white' : 'ring-1 ring-black/15 hover:ring-2 hover:ring-stone-500'
                  }`}
                  style={{ backgroundColor: c.hex || '#d6d3d1' }}
                />
              ))}
            </div>
          </div>
        )}

        {sizes.length > 0 && (
          <div className="mt-4">
            <p className="text-[12px] font-semibold text-stone-700">Size</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  aria-pressed={size === s}
                  className={`rounded-full border px-3 py-1 text-[12px] transition ${
                    size === s ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 text-stone-600 hover:border-stone-500'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          <p className="text-[12px] font-semibold text-stone-700">
            Quantity
            {moq > 1 && <span className="ml-2 font-normal text-stone-500">MOQ {moq} pcs</span>}
          </p>
          <div className="mt-2 flex items-center">
            <div className="flex items-center rounded-full border border-stone-300">
              <button
                type="button"
                onClick={() => setQty(quantity - 1)}
                disabled={quantity <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-l-full text-stone-700 transition hover:bg-stone-100 disabled:opacity-30"
                aria-label="Decrease quantity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M5 12h14" />
                </svg>
              </button>
              <input
                type="number"
                value={quantity}
                min={1}
                max={MAX_QTY}
                step={1}
                onChange={(e) => setQty(e.target.value)}
                className="w-20 border-0 bg-transparent text-center text-[13px] font-medium tabular-nums text-stone-900 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                aria-label="Quantity"
              />
              <button
                type="button"
                onClick={() => setQty(quantity + 1)}
                disabled={quantity >= MAX_QTY}
                className="flex h-9 w-9 items-center justify-center rounded-r-full text-stone-700 transition hover:bg-stone-100 disabled:opacity-30"
                aria-label="Increase quantity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <p className="mt-4 min-h-[1em] text-[12px] text-[#b7410e]" role="alert" aria-live="assertive">
          {error}
        </p>

        <div className="mt-3 flex gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-full border border-stone-300 px-4 py-2.5 text-[13px] font-medium text-stone-700 transition hover:border-stone-900 hover:text-stone-900 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!!blockedReason || busy}
            aria-describedby={blockedReason ? 'add-to-shortlist-blocked' : undefined}
            className="flex-1 rounded-full bg-[#e07a3a] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#b7410e] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#e07a3a]"
          >
            {busy ? 'Adding…' : 'Add to shortlist'}
          </button>
        </div>
        {blockedReason && (
          <p id="add-to-shortlist-blocked" className="mt-2 text-right text-[12px] text-stone-600">
            {blockedReason}
          </p>
        )}
      </div>
    </div>
  )
}
