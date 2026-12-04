import { CONFIRMED_TEXT } from '../data/selection.js'
/**
 * "Add to shortlist" / "✓ Added" button of a product card (project picking).
 * pick = { mode: 'add' | 'disabled', added, busy, disabledText, onToggle }. Clicking "✓ Added" takes the product off again.
 * With mode 'disabled' (confirmed selection) the button cannot be used and says why, as its title and as small visible text.
 */
export default function PickButton({ pick }) {
  const disabled = pick.mode === 'disabled' || !!pick.busy
  const reason = pick.mode === 'disabled' ? pick.disabledText || CONFIRMED_TEXT : ''
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => pick.onToggle?.()}
        disabled={disabled}
        aria-pressed={pick.added ? 'true' : 'false'}
        title={reason || (pick.added ? 'Click to remove from the Shortlist' : 'Add to the Shortlist')}
        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
          pick.added
            ? 'border-[#e07a3a] bg-[#e07a3a] text-white hover:bg-[#b7410e]'
            : 'border-[#e07a3a] text-[#b7410e] hover:bg-[#e07a3a] hover:text-white disabled:border-stone-300 disabled:text-stone-400 disabled:hover:bg-transparent'
        }`}
      >
        {pick.added ? (
          '✓ Added'
        ) : (
          <>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add to shortlist
          </>
        )}
      </button>
      {reason ? <span className="max-w-[16rem] text-center text-[10px] leading-tight text-stone-500">{reason}</span> : null}
    </div>
  )
}
