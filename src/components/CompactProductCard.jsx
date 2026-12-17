import { useState } from 'react'
import ColorSwatches from './ColorSwatches.jsx'
import AskCyndiButton from './AskCyndiButton.jsx'
import CardImage from './CardImage.jsx'
import { TierPills } from './CardParts.jsx'

/**
 * Compact product card — product name plus the quoting essentials:
 * image, colours, sizes, MOQ / lead time and price labels.
 * Description, features, materials, spec and price-notes are intentionally omitted.
 * Shares ProductImage / ColorSwatches / quantity-table styling with ProductCard.
 */
// ask = { onAsk, requested } for "Ask Cyndi to add to a project" (roles that may edit selections); absent = browse only.
export default function CompactProductCard({ product, onOpenGallery, ask }) {
  const [activeIndex, setActiveIndex] = useState(null)

  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const mainImage = product.colors?.[activeIndex]?.image || product.image || gallery[0]
  const pricing = product.pricing || []
  // sizeChart may be an array (normal) or a single URL (legacy rows).
  const charts = Array.isArray(product.sizeChart)
    ? product.sizeChart.filter(Boolean)
    : product.sizeChart
      ? [product.sizeChart]
      : []

  return (
    <div className="quote-detail-wrapper sc-compact mb-4">
      <div className="quote-detail-content h-full rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,31,58,0.04)] transition hover:border-stone-300 hover:shadow-[0_10px_28px_rgba(15,31,58,0.08)]">
        <div className="quote-thumbnail-container text-center">
          <div className="detail-wrapper relative overflow-hidden rounded-xl">
            <CardImage key={mainImage} gallery={gallery} cover={product.image} preview={product.coverPreview} src={mainImage} alt={product.name} label={`View ${product.name} images`} onOpen={onOpenGallery} />
          </div>
          {ask && (
            <div className="cart-action flex justify-center pt-2.5">
              <AskCyndiButton ask={ask} />
            </div>
          )}
        </div>

        <div className="quote-details detail_view">
          <h5 className="quote-name-text mt-2 text-[13px] font-bold leading-snug text-stone-900">
            {product.name}
          </h5>

          <ColorSwatches
            colors={product.colors}
            activeIndex={activeIndex}
            onSelect={(c, i) => setActiveIndex(i === activeIndex ? null : i)}
          />

          <div className="quote-details-info">
            <h4 className="mb-1 mt-3 text-[12px] font-bold text-stone-900">Sizes</h4>
            <p className="text-[12px] text-stone-600">
              {product.sizes?.length > 0 ? product.sizes.join(' · ') : '—'}
              {charts.length > 0 && (
                <>
                  {' · '}
                  <button
                    type="button"
                    onClick={() => onOpenGallery?.(charts, 0, 'Size Chart')}
                    className="font-medium text-[#b7410e] underline underline-offset-2 transition hover:text-[#e07a3a]"
                  >
                    Size Chart{charts.length > 1 ? ` (${charts.length})` : ''}
                  </button>
                </>
              )}
            </p>
          </div>

          {(product.moq || product.leadTime) && (
            <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
              {product.moq ? (
                <p className="text-[12px] text-stone-500">
                  <span className="font-bold text-stone-700">MOQ:</span> {product.moq} pcs
                </p>
              ) : null}
              {product.leadTime ? (
                <p className="text-[12px] text-stone-500">
                  <span className="font-bold text-stone-700">Lead time:</span> {product.leadTime} days
                </p>
              ) : null}
            </div>
          )}

          <TierPills pricing={pricing} currency={product.currency} sizes={product.sizes} />
        </div>
      </div>
    </div>
  )
}
