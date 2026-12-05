import { useId } from 'react'
/**
 * Optional choice next to an "Add to shortlist" button (project mode, editors): the size and the quantity to add now. The colour is the
 * swatch that is active on the card. Nothing chosen = the product is added on its own (quantities later in the Shortlist step).
 * pick.options = { sizes[] } from the project's Showcase entry.
 */
export default function VariantFields({ pick, colorName = '', size, onSize, qty, onQty }) {
  const id = useId()
  if (!pick || pick.mode !== 'add' || !pick.options) return null
  const sizes = Array.isArray(pick.options.sizes) ? pick.options.sizes : []
  return (
    <div className="variant-fields mt-3 rounded-lg bg-stone-50 px-3 py-2.5" role="group" aria-label="Optional: colour, size and quantity to add">
      <p className="text-[11px] text-stone-500">
        Optional: pick a colour above, then a size and a quantity.{colorName ? <> Colour: <b className="text-stone-800">{colorName}</b>.</> : null}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {sizes.length > 0 && (
          <label className="flex items-center gap-1.5 text-[12px] text-stone-600" htmlFor={`${id}-size`}>
            Size
            <select id={`${id}-size`} value={size} onChange={(e) => onSize(e.target.value)} className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[12px] text-stone-900">
              <option value="">First size</option>
              {sizes.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center gap-1.5 text-[12px] text-stone-600" htmlFor={`${id}-qty`}>
          Quantity
          <input id={`${id}-qty`} type="number" min="1" max="100000" step="1" inputMode="numeric" value={qty} onChange={(e) => onQty(e.target.value)} placeholder="1"
            className="w-20 rounded-md border border-stone-300 bg-white px-2 py-1 text-[12px] text-stone-900" />
        </label>
      </div>
    </div>
  )
}
