import { useState } from 'react'
import CardDetails from './CardDetails.jsx'
import AskCyndiButton from './AskCyndiButton.jsx'
import CardImage from './CardImage.jsx'
import { productOutOfStock } from '../data/stock.js'
/**
 * Catalog product card — mirrors the Kotis .quote-detail-wrapper structure:
 * Thumbnail + name + sku + description + features + Colors + Sizes + tiered pricing table + Price Includes.
 * The Catalog is browse-only: no cart and no shortlist button. `ask` = { onAsk, requested } adds "Ask Cyndi to add to a project"
 * for roles that may edit selections; absent = no button.
 */
export default function ProductCard({ product, onOpenGallery, ask }) {
  // Identify the selected swatch by index: names may be blank, and two
  // swatches can share a name.
  const [activeIndex, setActiveIndex] = useState(null)
  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const colorImages = product.colors?.[activeIndex]?.image
  const mainImage = colorImages || product.image || gallery[0]
  const pricing = product.pricing || []
  const outOfStock = productOutOfStock(product)
  return (
    <div className="quote-detail-wrapper sc-compact mb-4">
      <div className="quote-detail-content h-full rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,31,58,0.04)] transition hover:border-stone-300 hover:shadow-[0_10px_28px_rgba(15,31,58,0.08)]">
        {/* Thumbnail + Ask Cyndi */}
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
          {ask && (
            <div className="cart-action pt-2.5">
              <AskCyndiButton ask={ask} />
            </div>
          )}
        </div>
        {/* Details */}
        <CardDetails product={product} pricing={pricing} showPriceText activeIndex={activeIndex} onSelectColor={(c, i) => setActiveIndex(i === activeIndex ? null : i)} onOpenGallery={onOpenGallery} />
      </div>
    </div>
  )
}
