import { useState } from 'react'
import ProductImage from './ProductImage.jsx'
/**
 * The picture area of a product card. Several photos get small previous / next
 * buttons on the card itself, so browsing does not require opening the lightbox;
 * clicking the picture still opens the larger view at the photo currently shown.
 * Without any photograph it is only the "Image pending" tile: no button, no
 * role, no tabindex, no zoom cursor, no lightbox.
 */
export default function CardImage({ gallery = [], src, cover, preview, alt, label, onOpen }) {
  // A reframed cover represents the first original photo. Keep that photo
  // as the zoom target without duplicating the slide in the carousel.
  const photos = Array.isArray(gallery) ? gallery.filter(Boolean) : []
  const framed = cover?.startsWith('/api/showcase/media?id=cv-') && photos.length && !photos.includes(cover)
  const primary = framed ? photos[0] : cover
  const selected = src === cover ? primary : src
  const slides = [...new Set([...photos, selected, primary].filter(Boolean))]
  const [view, setView] = useState(null)
  const [failed, setFailed] = useState(() => new Set())
  const thumb = preview && !failed.has(preview) ? preview : undefined
  const display = photo => (photo === primary ? [thumb, cover, photo] : [photo])
    .find(url => url && !failed.has(url))
  const images = slides.filter(display)
  const current = images.includes(view) ? view : selected
  const currentIndex = Math.max(0, images.indexOf(current))
  const shown = display(images[currentIndex])
  const hasCarousel = images.length > 1
  if (!shown) return <div className="sc-noimg-wrap overflow-hidden rounded-xl bg-white"><ProductImage alt={alt} /></div>

  const go = (delta) => (e) => {
    e.stopPropagation()
    setView(images[(currentIndex + delta + images.length) % images.length])
  }
  const open = () => onOpen?.(images, currentIndex, '', thumb ? { src: primary, url: thumb } : undefined)

  return (
    <div className="relative w-full">
      <button type="button" onClick={open} className="block w-full cursor-zoom-in overflow-hidden rounded-xl bg-white" aria-label={label}>
        <ProductImage key={shown} src={shown} alt={alt} onFail={() => setFailed(old => new Set(old).add(shown))} />
      </button>
      {hasCarousel && (
        <>
          <button
            type="button"
            onClick={go(-1)}
            className="absolute left-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-md transition hover:bg-white hover:text-[#b7410e]"
            aria-label="Previous image"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            type="button"
            onClick={go(1)}
            className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-md transition hover:bg-white hover:text-[#b7410e]"
            aria-label="Next image"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white backdrop-blur-sm">
            {currentIndex + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  )
}
