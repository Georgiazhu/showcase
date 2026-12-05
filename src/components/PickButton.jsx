import { CONFIRMED_TEXT } from '../data/selection.js'
/**
 * The Shortlist action of a product (card and detail view). The wording says where the product stands:
 *  - not on the Shortlist: a primary pill "Add to shortlist" (with a colour, size or quantity chosen: "Add Navy · L × 25 to shortlist");
 *  - on the Shortlist: "✓ On your Shortlist (N pcs)", "Add this variant" (only when something is chosen), "Remove from shortlist", "Open Shortlist";
 *  - read-only (viewers, a submitted Shortlist): the state and the reason, no buttons.
 * pick = { mode: 'add' | 'disabled' | 'readonly', added, pcs, busy, disabledText, onToggle(variant), onRemove, onOpenShortlist }
 * variant = { colorIndex, catalogueColor, size, qty } or null (nothing chosen).
 */
export function addLabel(variant) {
  if (!variant) return 'Add to shortlist'
  const bits = [variant.catalogueColor?.name, variant.size].filter(Boolean).join(' · ')
  const qty = variant.qty !== '' && variant.qty !== undefined && variant.qty !== null ? String(variant.qty) : ''
  if (bits && qty) return `Add ${bits} × ${qty} to shortlist`
  if (bits) return `Add ${bits} to shortlist`
  if (qty) return `Add ${qty} pcs to shortlist`
  return 'Add to shortlist'
}
export function stateText(pick) {
  const n = Number(pick?.pcs) || 0
  return `✓ On your Shortlist${n > 0 ? ` (${n} pcs)` : ''}`
}
function Plus() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}
export default function PickButton({ pick, variant = null, onDone, align = 'center' }) {
  const busy = !!pick.busy
  const items = align === 'start' ? 'items-start' : 'items-center'
  const reason = pick.mode === 'disabled' ? pick.disabledText || CONFIRMED_TEXT : pick.mode === 'readonly' ? pick.disabledText || '' : ''
  const state = pick.added ? <span className="sc-state" role="status">{stateText(pick)}</span> : null
  if (pick.mode !== 'add') {
    return (
      <div className={`sc-pickbox flex flex-col ${items} gap-1`}>
        {state}
        {reason ? <span className="sc-reason-text max-w-[18rem] text-[11px] leading-tight text-stone-500">{reason}</span> : null}
        {pick.added && pick.onOpenShortlist ? <button type="button" className="sc-link" onClick={pick.onOpenShortlist}>Open Shortlist</button> : null}
      </div>
    )
  }
  const add = (v) => Promise.resolve(pick.onToggle?.(v)).then((ok) => { if (ok && v) onDone?.() })
  return (
    <div className={`sc-pickbox flex flex-col ${items} gap-1.5`}>
      {state}
      {!pick.added ? (
        <button type="button" onClick={() => add(variant)} disabled={busy} title={variant ? 'Add this colour, size and quantity to the Shortlist' : 'Add to the Shortlist'} className="pick-btn pick-add inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60">
          <Plus />
          {addLabel(variant)}
        </button>
      ) : (
        <div className={`flex flex-wrap ${align === 'start' ? 'justify-start' : 'justify-center'} gap-1.5`}>
          {variant ? (
            <button type="button" onClick={() => add(variant)} disabled={busy} className="pick-btn pick-add inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60">
              <Plus />
              Add this variant
            </button>
          ) : null}
          <button type="button" onClick={() => pick.onRemove?.()} disabled={busy} className="pick-btn pick-secondary inline-flex items-center rounded-full border px-3 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60">
            Remove from shortlist
          </button>
        </div>
      )}
      {pick.added && pick.onOpenShortlist ? <button type="button" className="sc-link" onClick={pick.onOpenShortlist}>Open Shortlist</button> : null}
    </div>
  )
}
