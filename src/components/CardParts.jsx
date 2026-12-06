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
/** Price pills: sizes are already shown above, so size-driven products show only the price. */
export function TierPills({ pricing = [], currency, sizes = [] }) {
  if (!pricing.length) return null
  const symbol = currencySymbol(currency)
  const sizeList = (Array.isArray(sizes) ? sizes : []).filter(Boolean).map(String)
  const sizeDriven = sizeList.length > 0
  return (
    <ul className="sc-tierpills mt-2 flex flex-wrap justify-end gap-1" aria-label="Price options">
      {pricing.map((t, i) => {
        let prefix = String(t?.label ?? '').trim()
        // A label that only repeats the Sizes line adds no value.
        if (prefix && sizeList.includes(prefix)) prefix = ''
        if (prefix && pricing.length === 1 && prefix === sizeList.join(' · ')) prefix = ''
        // Clothing / one-size products need no prefix at all — the price is enough.
        if (!prefix && sizeDriven) prefix = ''
        // Products without a size line can still use the legacy quantity tier.
        if (!prefix && !sizeDriven) {
          const q = String(t?.quantity ?? '').trim()
          prefix = q ? `${pricing.length === 1 ? 'Qty ' : ''}${q}${pricing.length === 1 ? '' : '+'}` : ''
        }
        return (
          <li key={`${prefix || t?.quantity || ''}-${i}`} className="inline-flex items-baseline gap-1 rounded-full border border-stone-300 bg-stone-50 px-2.5 py-1 text-[12px] text-stone-700">
            {prefix && <span className="text-[11px] text-stone-500">{prefix} ·</span>}
            <b className="text-[13px] font-bold tracking-tight text-stone-900">{symbol}{formatAmount(t.price)}</b>
          </li>
        )
      })}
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
