import { useState } from 'react'
import ProductImage from './ProductImage.jsx'
/**
 * The picture area of a product card. With photographs it is ONE button that opens the lightbox (one photo: no prev / next, several: as usual).
 * Without any photograph (none listed, or the shown one cannot be loaded) it is only the "Image pending" tile:
 * no button, no role, no tabindex, no zoom cursor, no lightbox.
 */
export default function CardImage({ gallery, src, alt, label, onOpen }) {
  const [failedSrc, setFailedSrc] = useState('')
  if (!gallery.length || !src || failedSrc === src) return <div className="sc-noimg-wrap overflow-hidden rounded-xl bg-[#f2efe9]"><ProductImage src={src} alt={alt} /></div>
  return (
    <button type="button" onClick={() => onOpen?.(gallery, 0)} className="block w-full cursor-zoom-in overflow-hidden rounded-xl bg-[#f2efe9]" aria-label={label}>
      <ProductImage src={src} alt={alt} onFail={() => setFailedSrc(src)} />
    </button>
  )
}
