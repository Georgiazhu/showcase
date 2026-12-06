import ColorSwatches from './ColorSwatches.jsx'
import { DescriptionBlock, PriceDetails, TierPills } from './CardParts.jsx'
/**
 * The information block of a product card in its compact form: name and SKU, description and features together (5 lines, then View more),
 * Spec and materials on one line each, colours, sizes with the size chart link, MOQ / lead time on one line, price labels as one row of pills and the
 * price includes / notes behind "Price details". Everything is still reachable. pricing / showPriceText are empty / false without price.view.
 */
export default function CardDetails({ product, pricing, showPriceText, activeIndex, onSelectColor, onOpenGallery }) {
  const charts = Array.isArray(product.sizeChart) ? product.sizeChart.filter(Boolean) : product.sizeChart ? [product.sizeChart] : []
  const chartLink = charts.length > 0 && (
    <button type="button" onClick={() => onOpenGallery?.(charts, 0, 'Size Chart')} className="font-medium text-[#b7410e] underline underline-offset-2 transition hover:text-[#e07a3a]">
      {charts.length > 1 ? `Size Chart (${charts.length})` : 'Size Chart'}
    </button>
  )
  return (
    <div className="quote-details detail_view sc-details">
      <h5 className="quote-name-text mt-3 text-[14px] font-bold leading-snug text-stone-900">{product.name}</h5>
      <p className="quote-id-text text-[10px] text-stone-400">{product.sku}</p>
      <DescriptionBlock description={product.description} features={product.features || []} />
      {product.spec && <p className="sc-line mt-1 text-[12px] text-stone-500" title={product.spec}><span className="font-bold text-stone-700">Spec:</span> {product.spec}</p>}
      {product.materials && <p className="sc-line mt-1 text-[12px] text-stone-500" title={product.materials}><span className="font-bold text-stone-700">Materials:</span> {product.materials}</p>}
      <ColorSwatches colors={product.colors} activeIndex={activeIndex} onSelect={onSelectColor} />
      {(product.sizes?.length > 0 || chartLink) && (
        <p className="mt-2 text-[12px] text-stone-600">
          <span className="font-bold text-stone-900">Sizes:</span> {product.sizes?.length > 0 ? product.sizes.join(' · ') : ''}
          {product.sizes?.length > 0 && chartLink ? ' · ' : ''}
          {chartLink}
        </p>
      )}
      {(product.moq || product.leadTime) && (
        <p className="sc-meta mt-2 text-[12px] text-stone-500">
          {product.moq ? <span><span className="font-bold text-stone-700">MOQ:</span> {product.moq} pcs</span> : null}
          {product.moq && product.leadTime ? ' · ' : null}
          {product.leadTime ? <span><span className="font-bold text-stone-700">Lead time:</span> {product.leadTime} days</span> : null}
        </p>
      )}
      <TierPills pricing={pricing} currency={product.currency} sizes={product.sizes} />
      {showPriceText && <PriceDetails includes={product.priceIncludes} notes={product.priceNotes || []} />}
    </div>
  )
}
