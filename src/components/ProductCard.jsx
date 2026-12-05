import { useState } from 'react'
import AddToCartDialog from './AddToCartDialog.jsx'
import CardDetails from './CardDetails.jsx'
import PickButton from './PickButton.jsx'
import CardImage from './CardImage.jsx'
import { productOutOfStock } from '../data/stock.js'

/**
 * Product card — mirrors the Kotis .quote-detail-wrapper structure:
 * Thumbnail (Add to cart always visible) + name + sku + description + features
 * + Colors + Sizes + tiered pricing table + Price Includes
 */
// canOrder comes from the signed-in role and defaults to true so older callers keep working.
// pick = { mode: 'add'|'disabled', added, busy, disabledText, onToggle } for the project picking button; absent = no button (browse only).
export default function ProductCard({ product, onOpenGallery, onAddToCart, cartQtyFor, canOrder = true, pick }) {
  // Identify the selected swatch by index: names may be blank, and two
  // swatches can share a name.
  const [activeIndex, setActiveIndex] = useState(null)
  const [adding, setAdding] = useState(false)

  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const colorImages = product.colors?.[activeIndex]?.image
  const mainImage = colorImages || product.image || gallery[0]

  const pricing = product.pricing || []
  const outOfStock = productOutOfStock(product)

  return (
    <div className="quote-detail-wrapper sc-compact mb-4">
      <div className="quote-detail-content h-full rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,31,58,0.04)] transition hover:border-stone-300 hover:shadow-[0_10px_28px_rgba(15,31,58,0.08)]">
        {/* Thumbnail + Add to cart */}
        <div className="quote-thumbnail-container pb-2 text-center">
          <div className="detail-wrapper relative overflow-hidden rounded-xl">
            <CardImage gallery={gallery} src={mainImage} alt={product.name} label={`View ${product.name} images`} onOpen={onOpenGallery} />
            {outOfStock && (
              <span className="sc-oos pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#b7410e] shadow-sm">
                Out of stock
              </span>
            )}
            {gallery.length > 1 && (
              <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white backdrop-blur-sm">
                {gallery.length} photos
              </span>
            )}
          </div>

          {(canOrder || pick) && (
          <div className="cart-action pt-2.5">
            <div className="flex flex-col items-center gap-1.5">
              {canOrder && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-1 rounded-full bg-[#e07a3a] px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-[#b7410e]"
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
                </svg>
                Add to cart
              </button>
              )}
              {pick && <PickButton pick={pick} />}
            </div>
          </div>
          )}
        </div>

        {/* Details */}
        <CardDetails product={product} pricing={pricing} showPriceText activeIndex={activeIndex} onSelectColor={(c, i) => setActiveIndex(i === activeIndex ? null : i)} onOpenGallery={onOpenGallery} />
      </div>

      {adding && (
        <AddToCartDialog
          product={product}
          cartQtyFor={cartQtyFor}
          onClose={() => setAdding(false)}
          onAdd={(item, available) => {
            onAddToCart?.(item, available)
            setAdding(false)
          }}
        />
      )}
    </div>
  )
}
