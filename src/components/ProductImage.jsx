import { useState } from 'react'
/**
 * Product image — shows a placeholder when missing so the card never renders blank.
 * Swapping a colour swaps the image (mirrors Kotis .clickable-color-swatch).
 * fit="contain" (the product detail view): a fixed height, the whole picture visible, same height for the placeholder.
 */
export default function ProductImage({ src, alt, onClick, fit = 'cover' }) {
  const [failed, setFailed] = useState(false)
  const detail = fit === 'contain'
  if (!src || failed) {
    return (
      <div
        className={`sc-noimg flex ${detail ? 'h-[min(46vh,420px)]' : 'aspect-[4/5]'} w-full flex-col items-center justify-center gap-2 bg-[#f2efe9] text-stone-400`}
        onClick={onClick}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) onClick()
        }}
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
        <span className="px-3 text-center text-[11px] leading-tight">Image pending</span>
      </div>
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={detail ? 'h-[min(46vh,420px)] w-full bg-white object-contain' : 'aspect-[4/5] w-full object-cover transition duration-500 hover:scale-[1.03]'}
    />
  )
}
