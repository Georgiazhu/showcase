import { useEffect, useMemo, useRef, useState } from 'react'
import AddToCartDialog from './AddToCartDialog.jsx'
import ColorSwatches from './ColorSwatches.jsx'
import PickButton from './PickButton.jsx'
import ProductImage from './ProductImage.jsx'
import { currencySymbol, formatAmount } from '../data/currency.js'
import { productOutOfStock } from '../data/stock.js'
/**
 * The product detail view, two columns on a desktop (stacked on a narrow screen):
 *   left   the main picture (or the "Image pending" tile) with the thumbnails under it, a fixed height;
 *   right  name, SKU, description, MOQ / lead time / materials, features, colours, size, quantity, the quantity prices (only when the
 *          product carries them) and, at the bottom, the action area.
 * Inside a project the action area is the Shortlist control (PickButton): "Add to shortlist" / "Add <colour> · <size> × <qty> to shortlist",
 * or "✓ On your Shortlist (n pcs)" with "Add this variant", "Remove from shortlist" and "Open Shortlist"; viewers see the state and the reason.
 * There is no cart in a project. Outside a project, roles that may order get "Add to cart".
 */
const FEATURE_LIMIT = 3
export default function ProductDetailDialog({ product, onClose, onOpenGallery, onAddToCart, canOrder, pick, cartQtyFor }) {
  const closeRef = useRef(null)
  const boxRef = useRef(null)
  const [activeIndex, setActiveIndex] = useState(null) // the colour swatch
  const [thumb, setThumb] = useState(null) // a thumbnail picked by hand
  const [size, setSize] = useState('')
  const [qty, setQty] = useState('')
  const [moreFeatures, setMoreFeatures] = useState(false)
  const [adding, setAdding] = useState(false)
  const gallery = useMemo(() => (product.gallery?.length ? product.gallery : product.image ? [product.image] : []), [product])
  const colors = product.colors || []
  const colour = activeIndex !== null ? colors[activeIndex] : null
  const mainSrc = thumb !== null ? gallery[thumb] : colour?.image || product.image || gallery[0]
  const symbol = currencySymbol(product.currency)
  const pricing = product.pricing || []
  const features = product.features || []
  const sizes = Array.isArray(product.sizes) ? product.sizes.filter((s) => typeof s === 'string' && s) : []
  const picking = pick?.mode === 'add' && !!pick.options
  const variant = picking && (activeIndex !== null || size || qty !== '') ? { colorIndex: activeIndex, catalogueColor: colour, size, qty } : null
  const reset = () => { setActiveIndex(null); setThumb(null); setSize(''); setQty('') }
  const outOfStock = productOutOfStock(product)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[aria-label="Close gallery"]') && !adding) onClose()
      if (e.key === 'Tab' && boxRef.current && !adding) {
        const f = [...boxRef.current.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled])')]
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
  }, [onClose, adding])
  const openImage = () => { if (gallery.length) onOpenGallery?.(gallery, Math.max(0, gallery.indexOf(mainSrc))) }
  return (
    <div className="sc-detail-overlay fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-6" onClick={onClose}>
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label={product.name || 'Product detail'}
        className="sc-detail relative w-full max-w-5xl rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close product detail"
          className="sc-detail-close absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-stone-300 bg-white text-[20px] leading-none text-stone-600 hover:text-stone-900"
        >
          ×
        </button>
        <div className="grid gap-0 md:grid-cols-2">
          {/* left: picture and thumbnails */}
          <div className="sc-detail-left p-4 md:p-5">
            <div className="relative overflow-hidden rounded-xl bg-[#f2efe9]">
              {gallery.length ? (
                <button type="button" onClick={openImage} className="block w-full cursor-zoom-in" aria-label={`View ${product.name} images`}>
                  <ProductImage src={mainSrc} alt={product.name} fit="contain" />
                </button>
              ) : (
                <ProductImage src={mainSrc} alt={product.name} fit="contain" />
              )}
              {outOfStock && <span className="sc-oos pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#b7410e] shadow-sm">Out of stock</span>}
            </div>
            {gallery.length > 1 && (
              <ul className="sc-thumbs mt-3 flex flex-wrap gap-2" aria-label="Pictures">
                {gallery.map((g, i) => (
                  <li key={`${g}-${i}`}>
                    <button
                      type="button"
                      onClick={() => setThumb(i)}
                      aria-label={`Picture ${i + 1} of ${gallery.length}`}
                      aria-current={mainSrc === g ? 'true' : undefined}
                      className={`sc-thumb h-14 w-14 overflow-hidden rounded-lg border bg-white ${mainSrc === g ? 'border-stone-900' : 'border-stone-200'}`}
                    >
                      <img src={g} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* right: the facts, then the action area */}
          <div className="sc-detail-right flex min-w-0 flex-col p-4 pt-2 md:max-h-[min(88vh,760px)] md:overflow-y-auto md:p-5 md:pl-1">
            <h2 className="pr-10 text-[18px] font-semibold leading-snug text-stone-900">{product.name}</h2>
            <p className="text-[11px] text-stone-400">{product.sku}</p>
            {product.description && <p className="sc-desc mt-2 text-[13px] leading-relaxed text-stone-600">{product.description}</p>}
            {(product.moq || product.leadTime || product.materials) && (
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-stone-500">
                {product.moq ? <span><b className="text-stone-700">MOQ:</b> {product.moq} pcs</span> : null}
                {product.leadTime ? <span><b className="text-stone-700">Lead time:</b> {product.leadTime} days</span> : null}
                {product.materials ? <span><b className="text-stone-700">Materials:</b> {product.materials}</span> : null}
              </div>
            )}
            {features.length > 0 && (
              <div className="mt-2">
                <ul className="space-y-0.5">
                  {(moreFeatures ? features : features.slice(0, FEATURE_LIMIT)).map((f, i) => (
                    <li key={i} className="flex gap-2 text-[12px] leading-relaxed text-stone-600">
                      <span className="mt-[7px] h-[3px] w-[3px] shrink-0 rounded-full bg-[#e07a3a]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {features.length > FEATURE_LIMIT && (
                  <button type="button" className="sc-link mt-1" onClick={() => setMoreFeatures((v) => !v)} aria-expanded={moreFeatures}>
                    {moreFeatures ? 'Show fewer features' : `Show ${features.length - FEATURE_LIMIT} more features`}
                  </button>
                )}
              </div>
            )}
            <ColorSwatches colors={colors} activeIndex={activeIndex} onSelect={(c, i) => { setThumb(null); setActiveIndex(i === activeIndex ? null : i) }} />
            {(sizes.length > 0 || picking || canOrder) && (
              <div className="sc-variant mt-3 flex flex-wrap items-end gap-4">
                {sizes.length > 0 && picking ? (
                  <label className="flex flex-col gap-1 text-[12px] text-stone-600">
                    Size
                    <select value={size} onChange={(e) => setSize(e.target.value)} className="rounded-md border border-stone-300 bg-white px-2 py-1.5 text-[12px] text-stone-900">
                      <option value="">First size</option>
                      {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </label>
                ) : sizes.length > 0 ? (
                  <p className="text-[12px] text-stone-600"><b className="text-stone-700">Sizes:</b> {sizes.join(' · ')}</p>
                ) : null}
                {picking && (
                  <label className="flex flex-col gap-1 text-[12px] text-stone-600">
                    Quantity
                    <input type="number" min="1" max="100000" step="1" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="1" className="w-24 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-[12px] text-stone-900" />
                  </label>
                )}
              </div>
            )}
            {pricing.length > 0 && (
              <div className="sc-tiers mt-3" aria-label="Quantity prices">
                <p className="text-[12px] font-bold text-stone-900">Quantity prices</p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {pricing.map((t) => (
                    <li key={t.quantity} className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-[12px] text-stone-700">
                      {t.quantity}+ <b className="text-stone-900">{symbol}{formatAmount(t.price)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {/* the action area, always at the bottom of the right column */}
            <div className="sc-actions mt-auto border-t border-stone-100 pt-4">
              <div className="flex flex-col items-start gap-2">
                {canOrder && (
                  <button type="button" onClick={() => setAdding(true)} className="rounded-full bg-[#e07a3a] px-4 py-2 text-[12px] font-medium text-white transition hover:bg-[#b7410e]">Add to cart</button>
                )}
                {pick && <PickButton pick={pick} variant={variant} onDone={reset} align="start" />}
              </div>
            </div>
          </div>
        </div>
      </div>
      {adding && (
        <AddToCartDialog
          product={product}
          cartQtyFor={cartQtyFor}
          onClose={() => setAdding(false)}
          onAdd={(item, available) => { onAddToCart?.(item, available); setAdding(false) }}
        />
      )}
    </div>
  )
}
