import ProductImage from './ProductImage.jsx'
import { currencySymbol, formatAmount } from '../data/currency.js'
import { productOutOfStock } from '../data/stock.js'
/**
 * The product card of the Showcase in project mode: the picture, name and SKU, a few facts, the colours as plain dots (display only),
 * the price (only for roles that see prices) and ONE button that opens the side drawer:
 *   not on the draft Shortlist  ->  "Add to shortlist"
 *   on the draft Shortlist      ->  "On shortlist · <pcs> pcs · Edit"
 *   read-only (viewer, submitted Shortlist) -> "View"
 * Colour, size and quantity are chosen in the drawer, never on the card. No toggle, no remove here.
 * pick = { mode: 'add' | 'readonly', added, pcs, onOpen }
 */
export default function ProjectProductCard({ product, pick, onOpenGallery, canSeePrice }) {
  const gallery = product.gallery?.length ? product.gallery : product.image ? [product.image] : []
  const mainImage = product.image || gallery[0]
  const symbol = currencySymbol(product.currency)
  const prices = (product.pricing || []).map((t) => Number(t.price)).filter((n) => Number.isFinite(n))
  const from = canSeePrice && prices.length ? Math.min(...prices) : null
  const colors = (product.colors || []).slice(0, 8)
  const more = (product.colors || []).length - colors.length
  const out = productOutOfStock(product)
  const open = () => pick?.onOpen?.()
  // The picture opens the photographs when there are any, otherwise the drawer: a click always does something.
  const onImage = () => (gallery.length ? onOpenGallery?.(gallery, 0) : open())
  const readOnly = !pick || pick.mode !== 'add'
  const label = readOnly ? 'View' : pick.added ? `On shortlist · ${pick.pcs} ${pick.pcs === 1 ? 'pc' : 'pcs'} · Edit` : 'Add to shortlist'
  return (
    <div className="quote-detail-wrapper pc-card mb-6">
      <div className="quote-detail-content flex h-full flex-col rounded-2xl border border-stone-200 bg-white p-3">
        <div className="detail-wrapper relative overflow-hidden rounded-xl">
          <button type="button" onClick={onImage} className="block w-full cursor-zoom-in overflow-hidden rounded-xl bg-[#f2efe9]" aria-label={`View ${product.name}`}>
            <ProductImage src={mainImage} alt={product.name} />
          </button>
          {out && <span className="sc-oos pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#b7410e] shadow-sm">Out of stock</span>}
        </div>
        <div className="mt-3 flex-1">
          <h5 className="quote-name-text text-[14px] font-semibold leading-snug text-stone-900">{product.name}</h5>
          <p className="mt-0.5 text-[11px] text-stone-400">{product.sku}</p>
          {(product.moq || product.leadTime) && (
            <p className="mt-1.5 text-[12px] text-stone-500">
              {[product.moq ? `MOQ ${product.moq} pcs` : '', product.leadTime ? `${product.leadTime} days` : ''].filter(Boolean).join(' · ')}
            </p>
          )}
          {product.description && <p className="pc-desc mt-1.5 text-[12px] leading-relaxed text-stone-600">{product.description}</p>}
          {colors.length > 0 && (
            <div className="pc-dots mt-2 flex flex-wrap items-center gap-1.5" aria-label={`Colours: ${(product.colors || []).map((c) => c.name).filter(Boolean).join(', ')}`}>
              {colors.map((c, i) => (
                <span key={`${c.name || c.hex}-${i}`} title={c.name || ''} className="pc-dot h-4 w-4 rounded-full ring-1 ring-black/15" style={{ backgroundColor: c.hex || '#d6d3d1' }} />
              ))}
              {more > 0 && <span className="text-[11px] text-stone-500">+{more}</span>}
            </div>
          )}
          {from !== null && <p className="pc-price mt-2 text-[13px] font-semibold text-stone-900">From {symbol}{formatAmount(from)}</p>}
        </div>
        <div className="mt-3">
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
    </div>
  )
}
