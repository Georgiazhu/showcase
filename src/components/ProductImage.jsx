import { useState } from 'react'

/**
 * Product image — shows a placeholder when missing so the card never renders blank.
 * Swapping a colour swaps the image (mirrors Kotis .clickable-color-swatch).
 */
export default function ProductImage({ src, alt, onFail }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className="sc-noimg flex aspect-[4/5] w-full flex-col items-center justify-center gap-2 bg-white text-stone-400"
      >
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
        <span className="px-3 text-center text-[11px] leading-tight">
          Image pending
        </span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={src.startsWith('data:') ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => { setFailed(true); onFail?.() }}
      className="aspect-[4/5] w-full object-cover transition duration-500 hover:scale-[1.03]"
    />
  )
}
