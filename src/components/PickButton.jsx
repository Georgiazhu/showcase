import { CONFIRMED_TEXT } from '../data/selection.js'
/**
 * "Add to shortlist" / "✓ Added" button of a product card (project picking).
 * pick = { mode: 'add' | 'disabled', added, busy, disabledText, onToggle }. Clicking "✓ Added" takes the product off again.
 * With mode 'disabled' (confirmed selection) the button cannot be used and says why, as its title and as small visible text.
 */
export default function PickButton({ pick, variant = null, onDone }) {
  const disabled = pick.mode === 'disabled' || !!pick.busy
  const reason = pick.mode === 'disabled' ? pick.disabledText || CONFIRMED_TEXT : ''
  // A colour, size or quantity was set on the card: the button adds that variant (the same product may be added again in another variant).
  const addsVariant = !!variant && pick.mode === 'add'
  const shownAdded = pick.added && !addsVariant
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => Promise.resolve(pick.onToggle?.(addsVariant ? variant : null)).then((ok) => { if (ok && addsVariant) onDone?.() })}
        disabled={disabled}
        aria-pressed={shownAdded ? 'true' : 'false'}
        title={reason || (addsVariant ? 'Add this colour, size and quantity to the Shortlist' : pick.added ? 'Click to remove from the Shortlist' : 'Add to the Shortlist')}
        className={`pick-btn${shownAdded ? ' pick-on' : ''} inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
          shownAdded
            ? 'border-[#e07a3a] bg-[#e07a3a] text-white hover:bg-[#b7410e]'
            : 'border-[#e07a3a] text-[#b7410e] hover:bg-[#e07a3a] hover:text-white disabled:border-stone-300 disabled:text-stone-400 disabled:hover:bg-transparent'
        }`}
      >
        {shownAdded ? (
          '✓ Added'
        ) : (
          <>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            {addsVariant ? 'Add this variant' : 'Add to shortlist'}
          </>
        )}
      </button>
      {reason ? <span className="max-w-[16rem] text-center text-[10px] leading-tight text-stone-500">{reason}</span> : null}
    </div>
  )
}
