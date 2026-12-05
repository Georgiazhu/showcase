import { useEffect, useRef } from 'react'
import ProductCard from './ProductCard.jsx'
/**
 * The product detail view: the full product (images, description, features, colours, sizes, quantity prices) in a dialog.
 * It opens from the product name, and from the product image when the product has no photographs to show in the lightbox.
 * Inside a project it carries the Shortlist controls (colour, size and quantity, "Add to shortlist" / "Add this variant", "✓ Added") and
 * no cart; outside a project it is the same product card with "Add to cart" for roles that may order.
 */
export default function ProductDetailDialog({ product, onClose, onOpenGallery, onAddToCart, canOrder, pick, cartQtyFor }) {
  const closeRef = useRef(null)
  const boxRef = useRef(null)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('[aria-label="Close gallery"]')) onClose()
      if (e.key === 'Tab' && boxRef.current) {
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
  }, [onClose])
  return (
    <div className="sc-detail-overlay fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8" onClick={onClose}>
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label={product.name || 'Product detail'}
        className="sc-detail relative w-full max-w-lg rounded-2xl bg-[#faf9f6] p-3 shadow-2xl"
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
        <ProductCard product={product} onOpenGallery={onOpenGallery} onAddToCart={onAddToCart} canOrder={canOrder} pick={pick} cartQtyFor={cartQtyFor} />
      </div>
    </div>
  )
}
