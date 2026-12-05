import { useLayoutEffect, useRef, useState } from 'react'
import { currencySymbol, formatAmount } from '../data/currency.js'
/**
 * Small parts that keep a product card compact. Nothing is removed from the page: long text is clamped (the full text stays in the page for
 * screen readers) and the rest sits behind a toggle.
 */
/** The description and the feature bullets as ONE block of at most 5 lines; "View more" / "View less" only when the content really overflows. The full text stays in the page. */
export function DescriptionBlock({ description = '', features = [] }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [overflows, setOverflows] = useState(false)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const measure = () => { if (!open) setOverflows(el.scrollHeight > el.clientHeight + 1) }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [description, features, open])
  if (!description && !features.length) return null
  return (
    <div className="mt-1.5">
      <div ref={ref} className={`sc-desc text-[12px] text-stone-600 ${open ? '' : 'sc-desc-clamp'}`}>
        {description && <p>{description}</p>}
        {features.length > 0 && (
          <ul>
            {features.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className="sc-bullet mt-[8px] h-[3px] w-[3px] shrink-0 rounded-full bg-[#e07a3a]" aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {(overflows || open) && (
        <button type="button" className="sc-more mt-0.5 text-[11px] font-medium text-[#b7410e] underline underline-offset-2" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'View less' : 'View more'}
        </button>
      )}
    </div>
  )
}
/** Quantity price tiers as one row of small pills (the caller passes [] without price.view). */
export function TierPills({ pricing = [], currency }) {
  if (!pricing.length) return null
  const symbol = currencySymbol(currency)
  return (
    <ul className="sc-tierpills mt-2 flex flex-wrap gap-1" aria-label="Quantity prices">
      {pricing.map((t) => (
        <li key={t.quantity} className="rounded-full border border-stone-200 px-2 py-0.5 text-[11px] text-stone-700">
          <span className="text-stone-500">{pricing.length === 1 ? 'Qty ' : ''}{t.quantity}{pricing.length === 1 ? '' : '+'}</span> · <b className="font-semibold">{symbol}{formatAmount(t.price)}</b>
        </li>
      ))}
    </ul>
  )
}
/** "Price details": what the price includes and the price notes, collapsed (price.view only: the caller does not render it otherwise). */
export function PriceDetails({ includes, notes = [] }) {
  const [open, setOpen] = useState(false)
  if (!includes && !notes.length) return null
  return (
    <div className="mt-1.5">
      <button type="button" className="sc-more text-[11px] font-medium text-[#b7410e] underline underline-offset-2" aria-expanded={open} onClick={() => setOpen((v) => !v)}>Price details</button>
      <div className={open ? 'mt-1' : 'sr-only'}>
        {includes && <p className="text-[12px] leading-snug text-stone-600"><span className="font-bold text-stone-700">Price includes:</span> {includes}</p>}
        {notes.map((n, i) => <p key={i} className="text-[11px] italic text-stone-400">{n}</p>)}
      </div>
    </div>
  )
}
