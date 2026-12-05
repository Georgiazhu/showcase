import { useState } from 'react'
import CardDetails from './CardDetails.jsx'
import CardImage from './CardImage.jsx'
import { productOutOfStock } from '../data/stock.js'
/**
 * The product card of the Showcase in project mode: the SAME information as the normal Showcase card (images, name, SKU, description, features,
 * MOQ, lead time, materials, spec / size chart link, colours, quantity price tiers and price notes; price data only with price.view),
 * without the ordering inputs. ONE button opens the side drawer where colour, size and quantity are chosen:
 *   not on the draft Shortlist  ->  "Add to shortlist"
 *   on the draft Shortlist      ->  "On shortlist · <pcs> pcs · Edit"
 *   read-only (viewer, submitted Shortlist) -> "View"
 * pick = { mode: 'add' | 'readonly', added, pcs, onOpen }
 */
export default function ProjectProductCard({ product, pick, onOpenGallery, canSeePrice }) {
  // Identify the selected swatch by index: names may be blank, and two
  // swatches can share a name.
  const [activeIndex, setActiveIndex] = useState(null)

  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const colorImages = product.colors?.[activeIndex]?.image
  const mainImage = colorImages || product.image || gallery[0]

  const pricing = canSeePrice ? product.pricing || [] : []
  const open = () => pick?.onOpen?.()
  const readOnly = !pick || pick.mode !== 'add'
  const label = readOnly ? 'View' : pick.added ? `On shortlist · ${pick.pcs} ${pick.pcs === 1 ? 'pc' : 'pcs'} · Edit` : 'Add to shortlist'
  const outOfStock = productOutOfStock(product)

  return (
    <div className="quote-detail-wrapper pc-card sc-compact mb-4">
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

          <div className="cart-action pt-2.5">
            <button
              type="button"
              onClick={open}
              disabled={!pick}
              className={`pc-btn ${readOnly ? 'pc-btn-view' : pick.added ? 'pc-btn-on' : 'pc-btn-add'} w-full rounded-full px-4 py-2 text-[12px] font-medium transition`}
            >
              {label}
            </button>
          </div>

        </div>
        {/* Details */}
        <CardDetails product={product} pricing={pricing} showPriceText={canSeePrice} activeIndex={activeIndex} onSelectColor={(c, i) => setActiveIndex(i === activeIndex ? null : i)} onOpenGallery={onOpenGallery} />
      </div>

    </div>
  )
}
