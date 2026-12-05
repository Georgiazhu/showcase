import { useState } from 'react'
import ColorSwatches from './ColorSwatches.jsx'
import PickButton from './PickButton.jsx'
import VariantFields from './VariantFields.jsx'
import ProductImage from './ProductImage.jsx'
import { currencySymbol, formatAmount } from '../data/currency.js'

/**
 * Compact product card — product name plus the quoting essentials:
 * image, MOQ, lead time, colours, sizes and the quantity price table.
 * Description, features, materials, spec and price-notes are intentionally omitted.
 * Shares ProductImage / ColorSwatches / quantity-table styling with ProductCard.
 */
export default function CompactProductCard({ product, onOpenGallery, onOpenDetail, pick }) {
  const [activeIndex, setActiveIndex] = useState(null)
  const [size, setSize] = useState('')
  const [qty, setQty] = useState('')

  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const mainImage = product.colors?.[activeIndex]?.image || product.image || gallery[0]
  const symbol = currencySymbol(product.currency)
  const pricing = product.pricing || []
  const variant = pick?.mode === 'add' && pick.options && (activeIndex !== null || size || qty !== '') ? { colorIndex: activeIndex, catalogueColor: activeIndex !== null ? product.colors?.[activeIndex] : null, size, qty } : null
  const resetVariant = () => { setActiveIndex(null); setSize(''); setQty('') }
  // sizeChart may be an array (normal) or a single URL (legacy rows).
  const charts = Array.isArray(product.sizeChart)
    ? product.sizeChart.filter(Boolean)
    : product.sizeChart
      ? [product.sizeChart]
      : []

  return (
    <div className="quote-detail-wrapper mb-6">
      <div className="quote-detail-content h-full rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_1px_2px_rgba(15,31,58,0.04)] transition hover:border-stone-300 hover:shadow-[0_10px_28px_rgba(15,31,58,0.08)]">
        <div className="quote-thumbnail-container text-center">
          <div className="detail-wrapper relative overflow-hidden rounded-xl">
            <button
              type="button"
              onClick={() => (gallery.length ? onOpenGallery?.(gallery, 0) : onOpenDetail?.())}
              className="block w-full cursor-zoom-in overflow-hidden rounded-xl bg-[#f2efe9]"
              aria-label={`View ${product.name} images`}
            >
              <ProductImage src={mainImage} alt={product.name} />
            </button>
            {gallery.length > 1 && (
              <span className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white backdrop-blur-sm">
                {gallery.length} photos
              </span>
            )}
          </div>
          {pick && (
            <div className="cart-action flex justify-center pt-2.5">
              <PickButton pick={pick} variant={variant} onDone={resetVariant} />
            </div>
          )}
        </div>

        <div className="quote-details detail_view">
          <h5 className="quote-name-text mt-2 text-[13px] font-bold leading-snug text-stone-900">
            {onOpenDetail ? (
              <button type="button" onClick={onOpenDetail} className="sc-name-btn text-left font-bold hover:underline hover:underline-offset-2" aria-label={`Open details of ${product.name}`}>
                {product.name}
              </button>
            ) : (
              product.name
            )}
          </h5>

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

          <ColorSwatches
            colors={product.colors}
            activeIndex={activeIndex}
            onSelect={(c, i) => setActiveIndex(i === activeIndex ? null : i)}
          />
          <VariantFields pick={pick} colorName={activeIndex !== null ? product.colors?.[activeIndex]?.name : ''} size={size} onSize={setSize} qty={qty} onQty={setQty} />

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

          {pricing.length > 0 && (
            <table className="quantity-table mt-3">
              <tbody>
                {pricing.length === 1 ? (
                  <>
                    <tr>
                      <td>Quantity</td>
                      <td>{pricing[0].quantity}</td>
                    </tr>
                    <tr>
                      <td>Price</td>
                      <td>
                        {symbol}
                        {formatAmount(pricing[0].price)}
                      </td>
                    </tr>
                  </>
                ) : (
                  pricing.map((tier) => (
                    <tr key={tier.quantity}>
                      <td>Quantity</td>
                      <td>
                        {tier.quantity} — {symbol}
                        {formatAmount(tier.price)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
